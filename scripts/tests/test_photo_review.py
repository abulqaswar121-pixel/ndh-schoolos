"""Synthetic fixtures only. Run: python -m unittest discover -s scripts/tests -v"""
import csv
import importlib.util
import io
import json
from pathlib import Path
import tempfile
import unittest
import zipfile

SPEC = importlib.util.spec_from_file_location('photo_review', Path(__file__).parents[1] / 'compile-photo-review.py')
compiler = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(compiler)


class PhotoReviewTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.source = Path(self.temp.name)
        self.config = {'schoolName': 'FICTIONAL TEST SCHOOL', 'session': '2099/2100',
                       'term': 'First Term', 'canonicalPages': ['a', 'b'],
                       'repeatViews': {'old': 'a'}, 'unprintedRowPages': ['b'],
                       'expectedCounts': {'test-m': 2},
                       'proposedNames': {'test-m': 'FICTIONAL TEST GROUP (Males)'}}
        self.write_config()
        self.page_fields = ['code', 'filename', 'group', 'sex', 'exact_name', 'teachers', 'rows',
                            'page_notes', 'rotation_clockwise_degrees']
        self.pages = [
            dict(zip(self.page_fields, ['a', 'first.jpg', 'test-m', 'Male', 'FICTIONAL GROUP',
                                       'FICTIONAL TEACHER A|FICTIONAL TEACHER B', '1-1', '', 90])),
            dict(zip(self.page_fields, ['b', 'second.jpg', 'test-m', 'Male', '', '', 'unprinted', '', 0])),
            dict(zip(self.page_fields, ['old', 'earlier.jpg', 'test-m', 'Male', 'FICTIONAL GROUP', '', '1-1', '', 0])),
        ]
        self.write_pages()
        (self.source / 'review.tsv').write_text('code\trow\tfield\tcode_type\tuncertainty\tproposed_reading\n')
        (self.source / 'a.psv').write_text('1|FICTIONAL LEARNER A|B5D|_|0 12.5 60|_ - ?|20 20 60|1 2 3|4 5 6|7 8 9\n')
        (self.source / 'b.psv').write_text('2|FICTIONAL LEARNER B?|B5|-|1 2 3|4 5 6|7 8 9|_ _ _|_ _ _|_ _ _\n')

    def write_config(self):
        (self.source / 'package.json').write_text(json.dumps(self.config))

    def write_pages(self):
        with (self.source / 'pages.tsv').open('w', newline='') as f:
            w = csv.DictWriter(f, fieldnames=self.page_fields, delimiter='\t')
            w.writeheader()
            w.writerows(self.pages)

    def compile(self, archive=None):
        return compiler.compile_package(self.source, archive)

    def payload(self):
        return json.loads(self.compile()['schoolos_import.json'])

    def test_all_six_subjects_three_explicit_cells_and_null_states(self):
        p = self.payload()
        learner = p['halaqat'][0]['learners'][0]
        self.assertEqual(len(learner['subjects']), 6)
        self.assertEqual(learner['subjects']['al_arabiyyah']['scores'], {'ca1': None, 'ca2': None, 'exam': None})
        self.assertEqual(learner['subjects']['al_arabiyyah']['cellStates'], {'ca1': 'blank', 'ca2': 'dash', 'exam': 'unreadable'})
        self.assertEqual(learner['subjects']['al_quran']['scores']['ca1'], 0)
        self.assertEqual(learner['subjects']['al_quran']['scores']['ca2'], 12.5)
        self.assertEqual(len(p['scoreRecords']), 12)
        self.assertEqual(p['summary']['scoreCells'], 36)

    def test_absence_is_not_zero_filled_or_daily_attendance(self):
        p = self.payload()
        self.assertTrue(all(a['daysAbsent'] is None for a in p['absenceTotals']))
        self.assertFalse(p['policy']['dailyAttendanceGenerated'])
        self.assertNotIn('dailyAttendance', p)

    def test_no_invented_saved_ids_or_continuation_sheet_numbers(self):
        p = self.payload()
        self.assertIsNone(p['existingSchoolId'])
        self.assertFalse(p['validation']['importReady'])
        group = p['halaqat'][0]
        self.assertIsNone(group['existingHalqahId'])
        self.assertEqual(len(group['teachers']), 2)
        self.assertTrue(all(t['existingStaffId'] is None for t in group['teachers']))
        l = group['learners'][1]
        self.assertIsNone(l['source']['sheetRow'])
        self.assertEqual(l['source']['proposedRosterOrdinal'], 2)
        self.assertIsNone(l['fullName'])
        self.assertEqual(l['proposedNameReading'], 'FICTIONAL LEARNER B')
        self.assertIsNone(l['conventionalPlacement']['arm'])
        self.assertIsNone(l['arabicPlacement'])

    def test_repeat_does_not_add_another_roster(self):
        p = self.payload()
        self.assertEqual(p['summary']['draftLearners'], 2)
        self.assertEqual(len(p['excludedRepeatViews']), 1)
        self.assertIn('REPEAT_VERSION_RECONCILIATION_REQUIRED', p['halaqat'][0]['learners'][0]['reviewFlags'])

    def test_deterministic_csv_and_json(self):
        self.assertEqual(self.compile(), self.compile())
        rows = list(csv.DictReader(io.StringIO(self.compile()['learners.csv'])))
        self.assertEqual(rows[0]['days_absent'], 'null')
        self.assertEqual(rows[0]['al_quran_ca1'], '0')
        self.assertEqual(rows[0]['al_arabiyyah_exam'], 'null')
        self.assertEqual(len([k for k in rows[0] if k.endswith(('_ca1', '_ca2', '_exam'))]), 18)

    def test_out_of_range_preserved_not_clamped(self):
        path = self.source / 'a.psv'
        path.write_text(path.read_text().replace('0 12.5 60', '-1 25 61'))
        p = self.payload()
        self.assertEqual(p['halaqat'][0]['learners'][0]['subjects']['al_quran']['scores'], {'ca1': -1, 'ca2': 25, 'exam': 61})
        self.assertEqual(p['summary']['outOfRangeCells'], 3)

    def test_cropped_not_mislabelled_as_blank_or_unreadable(self):
        self.config['croppedSubjects'] = {'a': ['al_arabiyyah']}
        self.write_config()
        l = self.payload()['halaqat'][0]['learners'][0]
        self.assertEqual(l['subjects']['al_arabiyyah']['cellStates']['exam'], 'cropped')

    def test_sex_mismatch_and_wrong_counts_rejected(self):
        self.pages[1]['sex'] = 'Female'
        self.write_pages()
        with self.assertRaisesRegex(ValueError, 'male and female'):
            self.compile()
        self.pages[1]['sex'] = 'Male'
        self.write_pages()
        self.config['expectedCounts']['test-m'] = 3
        self.write_config()
        with self.assertRaisesRegex(ValueError, 'Count reconciliation'):
            self.compile()

    def test_malformed_cell_counts_duplicate_and_noncontiguous_rows_rejected(self):
        path = self.source / 'b.psv'
        original = path.read_text()
        for text, message in [(original.replace('7 8 9', '7 8'), 'three cells'),
                              (original.replace('2|', '1|', 1), 'Duplicate roster'),
                              (original.replace('2|', '3|', 1), 'Non-contiguous')]:
            path.write_text(text)
            with self.assertRaisesRegex(ValueError, message):
                self.compile()
        path.write_text(original)

    def test_archive_inventory_complete_and_hashes_exact(self):
        archive = self.source / 'test.zip'
        with zipfile.ZipFile(archive, 'w') as z:
            for page in self.pages:
                z.writestr('exam/' + page['filename'], b'fictional-test-bytes-not-real-images')
        p = json.loads(self.compile(archive)['schoolos_import.json'])
        self.assertEqual(len(p['sourceArchive']['sha256']), 64)
        self.assertEqual(len(p['excludedRepeatViews'][0]['sha256']), 64)
        with zipfile.ZipFile(archive, 'a') as z:
            z.writestr('omitted.jpg', b'not-a-real-image')
        with self.assertRaisesRegex(ValueError, 'inventory differ'):
            self.compile(archive)

    def test_class_labels_are_not_arm_guesses(self):
        for raw, expected in [('B5', ('Basic 5', None)), ('B4D', ('Basic 4', 'D')),
                              ('B4GOLD', ('Basic 4', 'GOLD')), ('B4S', ('Basic 4', 'S')),
                              ('JSS3', ('JSS 3', None)), ('NUR3', ('Nursery 3', None))]:
            p = compiler.placement(raw)
            self.assertEqual((p['className'], p['arm']), expected)
        with self.assertRaisesRegex(ValueError, 'class label'):
            compiler.placement('guess')


if __name__ == '__main__':
    unittest.main()

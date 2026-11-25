import { A4Preview } from "../A4Preview";
import type { SchoolSettings } from "@/types/school";

export function PrintableLearnerCollection({ settings, subtitle, rows }: { settings: SchoolSettings; subtitle: string; rows: Array<Array<string | number>> }) {
  const batches = Array.from({ length: Math.max(1, Math.ceil(rows.length / 5)) }, (_, i) => rows.slice(i * 5, i * 5 + 5));
  return <div className="collection-pages">{batches.map((batch, index) => <A4Preview key={index}><section className="report-a4-page collection-staff-page">
    <header className="collection-header">
      <div className="collection-school-logo">{settings.logoDataUrl && <img src={settings.logoDataUrl} alt="School logo" />}</div>
      <div className="collection-school-name"><h1>{settings.name}</h1><p>{settings.address}</p></div>
      <div className="collection-ndh-logo"><img src="/apple-touch-icon.png" alt="NDH SchoolOS logo" /><strong>NDH SchoolOS</strong></div>
    </header>
    <h2>LEARNER DETAILS COLLECTION SHEET</h2>
    <p className="collection-note">{subtitle} • Page {index + 1} / {batches.length}</p>
    {batch.map((row, i) => <table key={i} className="learner-collection-table">
      <tbody>
        <tr><th>Admission ID</th><td>{row[0]}</td><th>Class / Halqah</th><td>{row[1]}</td></tr>
        <tr><th>Correct name (CAPITALS)</th><td colSpan={3}> </td></tr>
        <tr><th>Gender</th><td> </td><th>Birth date (YYYY-MM-DD)</th><td> </td></tr>
        <tr><th>Parent / guardian name</th><td> </td><th>Relationship</th><td> </td></tr>
        <tr><th>Parent phone</th><td> </td><th>Home address</th><td> </td></tr>
        <tr><th>Health notes</th><td colSpan={3}> </td></tr>
      </tbody>
    </table>)}
  </section></A4Preview>)}</div>;
}
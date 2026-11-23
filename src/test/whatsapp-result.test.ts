import { describe, expect, it } from "vitest";
import { whatsappDigits, whatsappResultLink } from "@/services/whatsappResult";

describe("whatsapp result link", () => {
  it("turns 0803 numbers into 234 numbers", () => {
    expect(whatsappDigits("0803 123 4567")).toBe("2348031234567");
    expect(whatsappDigits("+234 803 123 4567")).toBe("2348031234567");
  });
  it("rejects empty or short numbers", () => {
    expect(whatsappDigits("+234 ")).toBe("");
    expect(whatsappDigits("12345")).toBe("");
  });
  it("puts the message in the link", () => {
    expect(whatsappResultLink("08031234567", "Hi A")).toBe("https://wa.me/2348031234567?text=Hi%20A");
  });
});

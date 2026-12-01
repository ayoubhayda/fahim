import { describe, expect, it } from "vitest";
import { formatPhone, normalizePhone, waDigits } from "@/lib/phone";

describe("normalizePhone", () => {
  it.each([
    ["0611223344", "+212611223344"],
    ["06 11 22 33 44", "+212611223344"],
    ["06-11-22-33-44", "+212611223344"],
    ["0711223344", "+212711223344"],
    ["0522106456", "+212522106456"],
    ["611223344", "+212611223344"],
    ["+212611223344", "+212611223344"],
    ["+212 6 11 22 33 44", "+212611223344"],
    ["00212611223344", "+212611223344"],
    ["+2120611223344", "+212611223344"],
    ["  0611223344  ", "+212611223344"],
  ])("reads %s as %s", (input, expected) => {
    expect(normalizePhone(input)).toBe(expected);
  });

  it("accepts foreign numbers only with their country code", () => {
    expect(normalizePhone("+33612345678")).toBe("+33612345678");
    expect(normalizePhone("0033612345678")).toBe("+33612345678");
    expect(normalizePhone("33612345678")).toBeNull();
  });

  it.each(["", "abc", "06", "061122334", "06112233445", "0811223344", "+212811223344", "+21261122334", "+2126112233445", "+0611223344", "'; drop table user; --"])("refuses %j", (input) => {
    expect(normalizePhone(input)).toBeNull();
  });
});

describe("formatPhone / waDigits", () => {
  it("shows Moroccan numbers the local way", () => {
    expect(formatPhone("+212611223344")).toBe("06 11 22 33 44");
  });
  it("leaves other numbers and empties alone", () => {
    expect(formatPhone("+33612345678")).toBe("+33612345678");
    expect(formatPhone(null)).toBe("");
    expect(formatPhone(undefined)).toBe("");
  });
  it("keeps digits only for wa.me links", () => {
    expect(waDigits("+212 611-223344")).toBe("212611223344");
    expect(waDigits(null)).toBe("");
  });
});

import { describe, expect, it } from "vitest";
import { parseReportFilters, statusesFor, toQueryString } from "./report-filters";

describe("parseReportFilters", () => {
  it("usa valores por defecto", () => {
    expect(parseReportFilters({})).toEqual({ status: "open", target: undefined, community: undefined, page: 1 });
  });
  it("descarta solo los campos inválidos", () => {
    const f = parseReportFilters({ status: "resolved", target: "hack", page: "abc", community: "no-uuid" });
    expect(f).toMatchObject({ status: "resolved", page: 1 });
    expect(f.target).toBeUndefined();
    expect(f.community).toBeUndefined();
  });
  it("acepta uuid y página", () => {
    const id = "123e4567-e89b-42d3-a456-426614174000";
    expect(parseReportFilters({ community: id, page: "3", target: "message" })).toMatchObject({ community: id, page: 3, target: "message" });
  });
});

describe("statusesFor / toQueryString", () => {
  it("mapea filtros a estados", () => {
    expect(statusesFor("open")).toEqual(["open", "reviewing"]);
    expect(statusesFor("all")).toBeNull();
  });
  it("omite valores por defecto en la URL", () => {
    expect(toQueryString({ status: "open", page: 1 })).toBe("");
    expect(toQueryString({ status: "dismissed", page: 2 })).toBe("?status=dismissed&page=2");
  });
});

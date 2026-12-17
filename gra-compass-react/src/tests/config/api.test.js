import { describe, expect, it } from "vitest";
import { API_BASE_URL, resolveImageUrl } from "../../config/api";

describe("API image URL resolution", () => {
    it("resolves a relative image URL", () => {
        expect(
            resolveImageUrl("/api/trips/123/image?v=test.jpg"),
        ).toBe(
            `${API_BASE_URL}/api/trips/123/image?v=test.jpg`,
        );
    });

    it("preserves an absolute image URL", () => {
        const url = "https://example.com/images/alaska.jpg";

        expect(resolveImageUrl(url)).toBe(url);
    });

    it("returns null for a null image URL", () => {
        expect(resolveImageUrl(null)).toBeNull();
    });

    it("returns null for an undefined image URL", () => {
        expect(resolveImageUrl(undefined)).toBeNull();
    });

    it("returns null for an empty image URL", () => {
        expect(resolveImageUrl("")).toBeNull();
    });
});
import { configureStore } from "@reduxjs/toolkit";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import tripsReducer, {
    uploadTripImage,
    removeTripImage,
} from "../../store/tripsSlice";
import { API_BASE_URL } from "../../config/api";

describe("Trip image Redux integration", () => {
    let store;
    let fetchMock;

    const tripId = "alaska-trip";

    const existingTrip = {
        id: tripId,
        name: "Alaska",
        destination: "Alaska",
        registrationCount: 10,
        travelerCount: 15,
        imageUrl: null,
    };

    const imageUrl = `/api/trips/${tripId}/image?v=test-image.jpg`;

    const createImageFile = () =>
        new File(["image content"], "alaska.jpg", {
            type: "image/jpeg",
        });

    beforeEach(() => {
        fetchMock = vi.fn();
        vi.stubGlobal("fetch", fetchMock);

        store = configureStore({
            reducer: {
                trips: tripsReducer,
            },
            preloadedState: {
                trips: {
                    items: [{ ...existingTrip }],
                    status: "succeeded",
                    error: null,
                },
            },
        });
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("uploads an image using multipart PUT", async () => {
        const file = createImageFile();

        fetchMock.mockResolvedValue({
            ok: true,
            json: async () => ({
                ...existingTrip,
                imageUrl,
            }),
        });

        await store
            .dispatch(uploadTripImage({ id: tripId, file }))
            .unwrap();

        expect(fetchMock).toHaveBeenCalledTimes(1);

        const [url, options] = fetchMock.mock.calls[0];

        expect(url).toBe(
            `${API_BASE_URL}/api/trips/${tripId}/image`,
        );
        expect(options.method).toBe("PUT");
        expect(options.body).toBeInstanceOf(FormData);
        expect(options.body.get("image").name).toBe("alaska.jpg");
        expect(options.headers).toBeUndefined();
    });

    it("updates the image URL after a successful upload", async () => {
        fetchMock.mockResolvedValue({
            ok: true,
            json: async () => ({
                ...existingTrip,
                imageUrl,
            }),
        });

        await store
            .dispatch(
                uploadTripImage({
                    id: tripId,
                    file: createImageFile(),
                }),
            )
            .unwrap();

        expect(store.getState().trips.items[0].imageUrl).toBe(
            imageUrl,
        );
    });

    it("preserves unrelated trip information during upload", async () => {
        fetchMock.mockResolvedValue({
            ok: true,
            json: async () => ({
                id: tripId,
                imageUrl,
                registrationCount: 0,
                travelerCount: 0,
            }),
        });

        await store
            .dispatch(
                uploadTripImage({
                    id: tripId,
                    file: createImageFile(),
                }),
            )
            .unwrap();

        expect(store.getState().trips.items[0]).toEqual({
            ...existingTrip,
            imageUrl,
        });
    });

    it("replaces an existing image URL", async () => {
        store.dispatch(
            uploadTripImage.fulfilled(
                {
                    id: tripId,
                    imageUrl: "/api/trips/alaska-trip/image?v=old.jpg",
                },
                "previous-request",
                {},
            ),
        );

        fetchMock.mockResolvedValue({
            ok: true,
            json: async () => ({
                id: tripId,
                imageUrl,
            }),
        });

        await store
            .dispatch(
                uploadTripImage({
                    id: tripId,
                    file: createImageFile(),
                }),
            )
            .unwrap();

        expect(store.getState().trips.items[0].imageUrl).toBe(
            imageUrl,
        );
    });

    it("returns the backend validation error when upload fails", async () => {
        fetchMock.mockResolvedValue({
            ok: false,
            json: async () => ({
                message: "Only JPEG and PNG images are supported.",
            }),
        });

        await expect(
            store
                .dispatch(
                    uploadTripImage({
                        id: tripId,
                        file: createImageFile(),
                    }),
                )
                .unwrap(),
        ).rejects.toBe("Only JPEG and PNG images are supported.");

        expect(store.getState().trips.items[0].imageUrl).toBeNull();
    });

    it("preserves an existing image when replacement fails", async () => {
        store.dispatch(
            uploadTripImage.fulfilled(
                { id: tripId, imageUrl },
                "previous-request",
                {},
            ),
        );

        fetchMock.mockResolvedValue({
            ok: false,
            json: async () => ({
                message: "Unable to access image storage.",
            }),
        });

        await expect(
            store
                .dispatch(
                    uploadTripImage({
                        id: tripId,
                        file: createImageFile(),
                    }),
                )
                .unwrap(),
        ).rejects.toBe("Unable to access image storage.");

        expect(store.getState().trips.items[0].imageUrl).toBe(
            imageUrl,
        );
    });

    it("removes an image using DELETE", async () => {
        store.dispatch(
            uploadTripImage.fulfilled(
                { id: tripId, imageUrl },
                "previous-request",
                {},
            ),
        );

        fetchMock.mockResolvedValue({
            ok: true,
            json: async () => ({
                ...existingTrip,
                imageUrl: null,
            }),
        });

        await store.dispatch(removeTripImage(tripId)).unwrap();

        expect(fetchMock).toHaveBeenCalledWith(
            `${API_BASE_URL}/api/trips/${tripId}/image`,
            { method: "DELETE" },
        );

        expect(store.getState().trips.items[0]).toEqual(
            existingTrip,
        );
    });

    it("preserves the image when removal fails", async () => {
        store.dispatch(
            uploadTripImage.fulfilled(
                { id: tripId, imageUrl },
                "previous-request",
                {},
            ),
        );

        fetchMock.mockResolvedValue({
            ok: false,
            json: async () => ({
                message: "Trip image changed concurrently. Please retry.",
            }),
        });

        await expect(
            store.dispatch(removeTripImage(tripId)).unwrap(),
        ).rejects.toBe(
            "Trip image changed concurrently. Please retry.",
        );

        expect(store.getState().trips.items[0].imageUrl).toBe(
            imageUrl,
        );
    });

    it("handles a network failure during upload", async () => {
        fetchMock.mockRejectedValue(new Error("Failed to fetch"));

        await expect(
            store
                .dispatch(
                    uploadTripImage({
                        id: tripId,
                        file: createImageFile(),
                    }),
                )
                .unwrap(),
        ).rejects.toMatchObject({
            message: "Failed to fetch",
        });

        expect(store.getState().trips.items[0].imageUrl).toBeNull();
    });
});
import { configureStore } from "@reduxjs/toolkit";
import {
    render,
    screen,
    fireEvent,
    waitFor,
    cleanup,
} from "@testing-library/react";
import { Provider, useSelector } from "react-redux";
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";
import TripImageManager from "../../components/TripImageManager";
import tripsReducer from "../../store/tripsSlice";
import { resolveImageUrl } from "../../config/api";

describe("TripImageManager", () => {
    const tripId = "alaska-trip";
    const existingImageUrl =
        "/api/trips/alaska-trip/image?v=old.jpg";
    const newImageUrl =
        "/api/trips/alaska-trip/image?v=new.jpg";

    let fetchMock;
    let createObjectURLMock;
    let revokeObjectURLMock;

    beforeEach(() => {
        fetchMock = vi.fn();
        vi.stubGlobal("fetch", fetchMock);

        createObjectURLMock = vi.fn(() => "blob:test-preview");
        revokeObjectURLMock = vi.fn();

        vi.stubGlobal(
            "URL",
            Object.assign(class extends URL { }, {
                createObjectURL: createObjectURLMock,
                revokeObjectURL: revokeObjectURLMock,
            }),
        );
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    const renderManager = (imageUrl = null) => {
        const store = configureStore({
            reducer: {
                trips: tripsReducer,
            },
            preloadedState: {
                trips: {
                    items: [
                        {
                            id: tripId,
                            name: "Alaska",
                            imageUrl,
                        },
                    ],
                    status: "succeeded",
                    error: null,
                },
            },
        });

        const TestWrapper = () => {
            const trip = useSelector(
                (state) => state.trips.items[0],
            );

            return (
                <TripImageManager
                    tripId={trip.id}
                    imageUrl={trip.imageUrl}
                />
            );
        };

        return render(
            <Provider store={store}>
                <TestWrapper />
            </Provider>,
        );
    };

    const selectFile = (
        file = new File(["image"], "alaska.jpg", {
            type: "image/jpeg",
        }),
    ) => {
        fireEvent.change(screen.getByLabelText("Trip Image"), {
            target: { files: [file] },
        });
    };

    it("displays a placeholder when no image exists", () => {
        renderManager();

        expect(
            screen.getByText("No trip image"),
        ).toBeInTheDocument();
    });

    it("displays an existing trip image", () => {
        renderManager(existingImageUrl);

        expect(screen.getByAltText("Trip preview")).toHaveAttribute(
            "src",
            resolveImageUrl(existingImageUrl),
        );
    });

    it("disables saving until a file is selected", () => {
        renderManager();

        expect(
            screen.getByRole("button", { name: "Save Image" }),
        ).toBeDisabled();
    });

    it("previews a selected image and enables saving", () => {
        renderManager();

        selectFile();

        expect(screen.getByAltText("Trip preview")).toHaveAttribute(
            "src",
            "blob:test-preview",
        );

        expect(
            screen.getByRole("button", { name: "Save Image" }),
        ).toBeEnabled();

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("rejects unsupported file types", () => {
        renderManager();

        selectFile(
            new File(["image"], "alaska.gif", {
                type: "image/gif",
            }),
        );

        expect(screen.getByRole("alert")).toHaveTextContent(
            "Only JPEG and PNG images are supported.",
        );

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("rejects files larger than 5 MB", () => {
        renderManager();

        selectFile(
            new File(
                [new Uint8Array(5 * 1024 * 1024 + 1)],
                "large.jpg",
                { type: "image/jpeg" },
            ),
        );

        expect(screen.getByRole("alert")).toHaveTextContent(
            "Image cannot exceed 5 MB.",
        );
    });

    it("restores the existing image when selection is canceled", () => {
        renderManager(existingImageUrl);

        selectFile();

        fireEvent.click(
            screen.getByRole("button", { name: "Cancel" }),
        );

        expect(screen.getByAltText("Trip preview")).toHaveAttribute(
            "src",
            resolveImageUrl(existingImageUrl),
        );

        expect(revokeObjectURLMock).toHaveBeenCalledWith(
            "blob:test-preview",
        );

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("uploads and displays the saved image", async () => {
        renderManager();

        fetchMock.mockResolvedValue({
            ok: true,
            json: async () => ({
                id: tripId,
                imageUrl: newImageUrl,
            }),
        });

        selectFile();

        fireEvent.click(
            screen.getByRole("button", { name: "Save Image" }),
        );

        expect(await screen.findByRole("status")).toHaveTextContent(
            "Trip image saved successfully.",
        );

        expect(screen.getByAltText("Trip preview")).toHaveAttribute(
            "src",
            resolveImageUrl(newImageUrl),
        );

        expect(revokeObjectURLMock).toHaveBeenCalledWith(
            "blob:test-preview",
        );
    });

    it("displays an upload error and retains the preview", async () => {
        renderManager();

        fetchMock.mockResolvedValue({
            ok: false,
            json: async () => ({
                message: "Invalid or corrupted image file.",
            }),
        });

        selectFile();

        fireEvent.click(
            screen.getByRole("button", { name: "Save Image" }),
        );

        expect(await screen.findByRole("alert")).toHaveTextContent(
            "Invalid or corrupted image file.",
        );

        expect(screen.getByAltText("Trip preview")).toHaveAttribute(
            "src",
            "blob:test-preview",
        );

        expect(
            screen.getByRole("button", { name: "Save Image" }),
        ).toBeEnabled();
    });

    it("removes an existing image after confirmation", async () => {
        renderManager(existingImageUrl);

        vi.spyOn(window, "confirm").mockReturnValue(true);

        fetchMock.mockResolvedValue({
            ok: true,
            json: async () => ({
                id: tripId,
                imageUrl: null,
            }),
        });

        fireEvent.click(
            screen.getByRole("button", { name: "Remove Image" }),
        );

        expect(await screen.findByRole("status")).toHaveTextContent(
            "Trip image removed successfully.",
        );

        expect(
            screen.getByText("No trip image"),
        ).toBeInTheDocument();
    });

    it("does not remove an image when confirmation is canceled", () => {
        renderManager(existingImageUrl);

        vi.spyOn(window, "confirm").mockReturnValue(false);

        fireEvent.click(
            screen.getByRole("button", { name: "Remove Image" }),
        );

        expect(fetchMock).not.toHaveBeenCalled();

        expect(screen.getByAltText("Trip preview")).toHaveAttribute(
            "src",
            resolveImageUrl(existingImageUrl),
        );
    });

    it("preserves the existing image when removal fails", async () => {
        renderManager(existingImageUrl);

        vi.spyOn(window, "confirm").mockReturnValue(true);

        fetchMock.mockResolvedValue({
            ok: false,
            json: async () => ({
                message: "Unable to remove image.",
            }),
        });

        fireEvent.click(
            screen.getByRole("button", { name: "Remove Image" }),
        );

        expect(await screen.findByRole("alert")).toHaveTextContent(
            "Unable to remove image.",
        );

        expect(screen.getByAltText("Trip preview")).toHaveAttribute(
            "src",
            resolveImageUrl(existingImageUrl),
        );
    });

    it("revokes the preview URL when unmounted", async () => {
        const { unmount } = renderManager();

        selectFile();

        unmount();

        await waitFor(() => {
            expect(revokeObjectURLMock).toHaveBeenCalledWith(
                "blob:test-preview",
            );
        });
    });
});
import { useEffect, useId, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import {
    uploadTripImage,
    removeTripImage,
} from "../store/tripsSlice";
import { resolveImageUrl } from "../config/api";
import "../styles/TripImageManager.css";

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const TripImageManager = ({ tripId, imageUrl }) => {
    const dispatch = useDispatch();
    const inputId = useId();
    const fileInputRef = useRef(null);

    const [selectedFile, setSelectedFile] = useState(null);
    const [previewUrl, setPreviewUrl] = useState(null);
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    useEffect(() => {
        if (!previewUrl) {
            return;
        }

        return () => URL.revokeObjectURL(previewUrl);
    }, [previewUrl]);

    const clearSelection = () => {
        setSelectedFile(null);
        setPreviewUrl(null);

        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
    };

    const handleFileChange = (event) => {
        const file = event.target.files?.[0];

        setError("");
        setSuccess("");

        if (!file) {
            clearSelection();
            return;
        }

        if (!["image/jpeg", "image/png"].includes(file.type)) {
            clearSelection();
            setError("Only JPEG and PNG images are supported.");
            return;
        }

        if (file.size > MAX_FILE_SIZE) {
            clearSelection();
            setError("Image cannot exceed 5 MB.");
            return;
        }

        setSelectedFile(file);
        setPreviewUrl(URL.createObjectURL(file));
    };

    const handleSave = async () => {
        if (!selectedFile || isSaving) {
            return;
        }

        setIsSaving(true);
        setError("");
        setSuccess("");

        try {
            await dispatch(
                uploadTripImage({
                    id: tripId,
                    file: selectedFile,
                }),
            ).unwrap();

            clearSelection();
            setSuccess("Trip image saved successfully.");
        } catch (err) {
            setError(
                typeof err === "string"
                    ? err
                    : err?.message || "Failed to upload trip image.",
            );
        } finally {
            setIsSaving(false);
        }
    };

    const handleRemove = async () => {
        if (!imageUrl || isSaving) {
            return;
        }

        if (!window.confirm("Are you sure you want to remove this trip image?")) {
            return;
        }

        setIsSaving(true);
        setError("");
        setSuccess("");

        try {
            await dispatch(removeTripImage(tripId)).unwrap();

            clearSelection();
            setSuccess("Trip image removed successfully.");
        } catch (err) {
            setError(
                typeof err === "string"
                    ? err
                    : err?.message || "Failed to remove trip image.",
            );
        } finally {
            setIsSaving(false);
        }
    };

    const displayedImage = selectedFile
        ? previewUrl
        : resolveImageUrl(imageUrl);

    return (
        <section className="trip-image-manager">
            <label htmlFor={inputId}>Trip Image</label>

            <div className="trip-image-manager-content">
                <div className="trip-image-manager-preview">
                    {displayedImage ? (
                        <img src={displayedImage} alt="Trip preview" />
                    ) : (
                        <span>No trip image</span>
                    )}
                </div>

                <input
                    ref={fileInputRef}
                    id={inputId}
                    type="file"
                    accept="image/jpeg,image/png"
                    onChange={handleFileChange}
                    disabled={isSaving}
                />

                <small>JPEG or PNG. Maximum file size: 5 MB.</small>

                <div className="trip-image-manager-actions">
                    <button
                        type="button"
                        onClick={handleSave}
                        disabled={!selectedFile || isSaving}
                    >
                        {isSaving ? "Please wait..." : "Save Image"}
                    </button>

                    {selectedFile && (
                        <button
                            type="button"
                            onClick={clearSelection}
                            disabled={isSaving}
                        >
                            Cancel
                        </button>
                    )}

                    {imageUrl && (
                        <button
                            type="button"
                            className="delete-button"
                            onClick={handleRemove}
                            disabled={isSaving}
                        >
                            Remove Image
                        </button>
                    )}
                </div>

                {error && (
                    <p className="trip-image-error" role="alert">
                        {error}
                    </p>
                )}

                {success && (
                    <p className="trip-image-success" role="status">
                        {success}
                    </p>
                )}
            </div>
        </section>
    );
};

export default TripImageManager;
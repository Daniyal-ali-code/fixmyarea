const MAX_OUTPUT_BYTES = Math.floor(1.15 * 1024 * 1024);
const MAX_INPUT_BYTES = 25 * 1024 * 1024;
const MAX_IMAGE_EDGE = 1600;

function isSupportedImage(file) {
  const extension = file.name.split(".").pop()?.toLowerCase();
  return (
    file.type.startsWith("image/") ||
    ["jpg", "jpeg", "png", "webp", "heic", "heif"].includes(extension)
  );
}

async function decodeImage(file) {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file);
    } catch {
      // Fall back to HTMLImageElement for browsers with a different decoder.
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    return await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("This browser cannot read the selected image format."));
      image.src = objectUrl;
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function canvasToBlob(canvas, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => blob ? resolve(blob) : reject(new Error("The image could not be processed.")),
      "image/jpeg",
      quality
    );
  });
}

export async function prepareReportImage(file) {
  if (!isSupportedImage(file)) {
    throw new Error(`"${file.name}" is not a supported image.`);
  }
  if (file.size <= 0 || file.size > MAX_INPUT_BYTES) {
    throw new Error(`"${file.name}" is too large to process on this phone. Choose an image under 25 MB.`);
  }

  let decoded;
  try {
    decoded = await decodeImage(file);
  } catch {
    const extension = file.name.split(".").pop()?.toLowerCase();
    if (["heic", "heif"].includes(extension) || /heic|heif/i.test(file.type)) {
      throw new Error(
        `"${file.name}" is an HEIC/HEIF photo that this browser cannot convert. Change your phone camera format to JPEG / Most Compatible, then select the photo again.`
      );
    }
    throw new Error(`"${file.name}" could not be opened. Try another photo or save it as JPEG first.`);
  }

  try {
    const sourceWidth = decoded.width || decoded.naturalWidth;
    const sourceHeight = decoded.height || decoded.naturalHeight;
    if (!sourceWidth || !sourceHeight) {
      throw new Error(`"${file.name}" has invalid image dimensions.`);
    }

    const scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(sourceWidth, sourceHeight));
    let width = Math.max(1, Math.round(sourceWidth * scale));
    let height = Math.max(1, Math.round(sourceHeight * scale));
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("Image processing is not available in this browser.");

    let blob;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      canvas.width = width;
      canvas.height = height;
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, width, height);
      context.drawImage(decoded, 0, 0, width, height);

      const quality = Math.max(0.55, 0.84 - attempt * 0.07);
      blob = await canvasToBlob(canvas, quality);
      if (blob.size <= MAX_OUTPUT_BYTES) break;

      width = Math.max(1, Math.round(width * 0.82));
      height = Math.max(1, Math.round(height * 0.82));
    }

    if (!blob || blob.size > MAX_OUTPUT_BYTES) {
      throw new Error(`"${file.name}" could not be reduced enough. Choose a smaller photo.`);
    }

    const baseName = file.name.replace(/\.[^.]+$/, "") || "report-photo";
    return new File([blob], `${baseName}.jpg`, {
      type: "image/jpeg",
      lastModified: Date.now(),
    });
  } finally {
    if (typeof decoded.close === "function") decoded.close();
  }
}

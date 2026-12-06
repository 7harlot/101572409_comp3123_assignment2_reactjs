const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const multer = require('multer');
const config = require('../config/env');
const ApiError = require('../utils/ApiError');
const logger = require('../utils/logger');

// Where pictures are saved. In Docker this folder is a named volume, so files survive restarts.
const UPLOAD_DIRECTORY = path.join(__dirname, '..', 'uploads');

// The only image types we accept, and the extension we give each one.
// We pick the extension ourselves: the client's original file name is never used on disk,
// so names like "../../server.js" or "evil.html" can't do anything.
const ALLOWED_IMAGE_TYPES = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
};

// The first bytes ("magic numbers") of each allowed format. The Content-Type header is just a claim
// the client makes, so after saving we read the real file start and check it matches.
const FILE_SIGNATURES = {
    'image/jpeg': (bytes) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
    'image/png': (bytes) => bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
    'image/webp': (bytes) => bytes.subarray(0, 4).toString('ascii') === 'RIFF' && bytes.subarray(8, 12).toString('ascii') === 'WEBP',
};

const storage = multer.diskStorage({
    destination: UPLOAD_DIRECTORY,
    // Random, unguessable name: one employee's picture URL tells you nothing about anyone else's
    filename(req, file, saveAs) {
        saveAs(null, `${crypto.randomUUID()}${ALLOWED_IMAGE_TYPES[file.mimetype]}`);
    },
});

const multerUpload = multer({
    storage,
    limits: {
        fileSize: config.maxUploadMb * 1024 * 1024,
        files: 1, // exactly one picture per request
        fields: 0, // no extra text fields: employee data still goes through the JSON endpoints + validators
    },
    fileFilter(req, file, accept) {
        if (!ALLOWED_IMAGE_TYPES[file.mimetype]) {
            return accept(new ApiError(400, 'profile_picture must be a JPEG, PNG or WEBP image'));
        }
        accept(null, true);
    },
}).single('profile_picture'); // the multipart form field name the frontend must use

// Deletes a file and ignores "already gone": used for cleanup, so it must never throw
async function removeUploadedFile(fileName) {
    if (!fileName) return;
    try {
        await fs.unlink(path.join(UPLOAD_DIRECTORY, path.basename(fileName)));
    } catch (error) {
        if (error.code !== 'ENOENT') logger.warn('Could not delete uploaded file', { fileName, error: error.message });
    }
}

// Reads the first 12 bytes of the saved file and checks them against the declared type
async function hasMatchingSignature(file) {
    const fileHandle = await fs.open(file.path, 'r');
    try {
        const { buffer } = await fileHandle.read(Buffer.alloc(12), 0, 12, 0);
        return FILE_SIGNATURES[file.mimetype](buffer);
    } finally {
        await fileHandle.close();
    }
}

// The middleware used by the route: run Multer, then verify what it saved.
// Multer is wrapped in a Promise so its errors flow into our central errorHandler like any other.
async function uploadProfilePicture(req, res, next) {
    await new Promise((resolve, reject) => {
        multerUpload(req, res, (error) => (error ? reject(error) : resolve()));
    });

    if (!req.file) {
        throw new ApiError(400, 'Validation failed', [
            { field: 'profile_picture', message: 'profile_picture file is required (multipart/form-data)' },
        ]);
    }

    if (!(await hasMatchingSignature(req.file))) {
        await removeUploadedFile(req.file.filename);
        logger.warn('Upload rejected: file content does not match its type', { userId: req.user?.id, declaredType: req.file.mimetype });
        throw new ApiError(400, 'profile_picture content is not a valid image of the declared type');
    }

    next();
}

module.exports = { uploadProfilePicture, removeUploadedFile, UPLOAD_DIRECTORY };

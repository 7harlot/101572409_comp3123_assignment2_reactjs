const Employee = require('../models/Employee');
const ApiError = require('../utils/ApiError');
const logger = require('../utils/logger');
const { removeUploadedFile } = require('../middleware/uploadProfilePicture');

// Makes user input safe to put inside a RegExp: "a.b*" must match the text "a.b*", not "a" + any char...
// Without this, a search for ".*" would match everything and a crafted pattern could hang the database (ReDoS).
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Every function takes ownerId FIRST and it always comes from req.user (the verified JWT).
// Nothing in the request body or URL can change whose employees are read or written.

async function listEmployees(ownerId) {
    // The owner filter is part of the database query itself: other users' rows are never even loaded
    return Employee.find({ user: ownerId }).sort({ created_at: -1 });
}

// Search the caller's employees by department and/or position.
// Partial and case-insensitive: "eng" finds "Engineering". If both are given, both must match.
// The owner filter is ALWAYS added, so search can never reveal another user's employees.
async function searchEmployees(ownerId, { department, position }) {
    const filter = { user: ownerId };
    if (department) filter.department = { $regex: escapeRegex(department), $options: 'i' };
    if (position) filter.position = { $regex: escapeRegex(position), $options: 'i' };
    return Employee.find(filter).sort({ created_at: -1 });
}

async function createEmployee(ownerId, employeeFields) {
    const employee = await Employee.create({ ...employeeFields, user: ownerId });
    logger.info('Employee created', { userId: ownerId, employeeId: employee.id });
    return employee;
}

// Loads one employee and checks it belongs to ownerId.
//   no such employee           -> 404 Not Found
//   belongs to a different user -> 403 Forbidden (and an authorization-failure log line)
async function getOwnedEmployee(ownerId, employeeId) {
    const employee = await Employee.findById(employeeId);
    if (!employee) {
        throw new ApiError(404, 'Employee not found');
    }
    if (!employee.user.equals(ownerId)) {
        logger.warn('Authorization failed: employee belongs to another user', { userId: ownerId, employeeId });
        throw new ApiError(403, 'You do not have permission to access this employee');
    }
    return employee;
}

async function updateEmployee(ownerId, employeeId, changes) {
    await getOwnedEmployee(ownerId, employeeId);
    // Filter by _id AND owner again, so the write itself can only ever touch the caller's document
    const updatedEmployee = await Employee.findOneAndUpdate(
        { _id: employeeId, user: ownerId },
        changes,
        { new: true, runValidators: true }
    );
    logger.info('Employee updated', { userId: ownerId, employeeId, fields: Object.keys(changes) });
    return updatedEmployee;
}

// Saves a new picture file name on an employee the caller owns, and deletes the old file.
// The ownership check already ran in the route (requireOwnedEmployee) before the upload was accepted.
async function setProfilePicture(ownerId, employeeId, newFileName) {
    const employee = await getOwnedEmployee(ownerId, employeeId);
    const previousFileName = employee.profile_picture;
    employee.profile_picture = newFileName;
    await employee.save();
    await removeUploadedFile(previousFileName); // only after the DB points at the new file
    logger.info('Profile picture updated', { userId: ownerId, employeeId });
    return employee;
}

async function deleteEmployee(ownerId, employeeId) {
    const employee = await getOwnedEmployee(ownerId, employeeId);
    await Employee.deleteOne({ _id: employeeId, user: ownerId });
    await removeUploadedFile(employee.profile_picture); // don't leave orphan pictures on disk
    logger.info('Employee deleted', { userId: ownerId, employeeId });
}

module.exports = {
    listEmployees,
    searchEmployees,
    createEmployee,
    getOwnedEmployee,
    updateEmployee,
    setProfilePicture,
    deleteEmployee,
};

const employeeService = require('../services/employeeService');

// Checks that :eid exists and belongs to the logged-in user BEFORE we accept an upload,
// so a stranger's request is rejected (404/403) without ever writing a file to disk.
async function requireOwnedEmployee(req, res, next) {
    await employeeService.getOwnedEmployee(req.user.id, req.params.eid);
    next();
}

module.exports = requireOwnedEmployee;

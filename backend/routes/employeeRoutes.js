const express = require('express');
const authenticate = require('../middleware/authenticate');
const requireOwnedEmployee = require('../middleware/requireOwnedEmployee');
const { uploadProfilePicture } = require('../middleware/uploadProfilePicture');
const validateRequest = require('../validators/validateRequest');
const {
    createEmployeeRules,
    employeeIdParamRules,
    updateEmployeeRules,
    requireAtLeastOneField,
    employeeIdQueryRules,
    searchEmployeeRules,
    requireSearchTerm,
} = require('../validators/employeeValidators');
const employeeController = require('../controllers/employeeController');

const employeeRoutes = express.Router();

// Every employee route requires a valid JWT. This runs before validation,
// so an anonymous caller gets 401 and learns nothing about the expected fields.
employeeRoutes.use(authenticate);

employeeRoutes.get('/employees', employeeController.getAllEmployees);
// Must be declared BEFORE /employees/:eid, otherwise Express would treat "search" as an :eid
employeeRoutes.get('/employees/search', searchEmployeeRules, validateRequest, requireSearchTerm, employeeController.searchEmployees);
employeeRoutes.post('/employees', createEmployeeRules, validateRequest, employeeController.createEmployee);
employeeRoutes.get('/employees/:eid', employeeIdParamRules, validateRequest, employeeController.getEmployeeById);
employeeRoutes.put('/employees/:eid', updateEmployeeRules, validateRequest, requireAtLeastOneField, employeeController.updateEmployee);
// Picture upload: validate id -> check ownership -> save + verify file -> store file name
employeeRoutes.post(
    '/employees/:eid/picture',
    employeeIdParamRules,
    validateRequest,
    requireOwnedEmployee,
    uploadProfilePicture,
    employeeController.uploadProfilePicture
);
// The spec puts the id in the query string for DELETE: /employees?eid=xxx
employeeRoutes.delete('/employees', employeeIdQueryRules, validateRequest, employeeController.deleteEmployee);

module.exports = employeeRoutes;

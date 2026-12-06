// Integration tests for the Assignment 2 additions (search, picture upload, CORS) plus the
// Assignment 1 security rules they must keep (JWT, ownership).
// They talk to a REAL MongoDB, using the separate "comp3123_assignment2_test" database.
//
// Run:  docker compose up -d mongo    (or any local mongod)
//       npm test
process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-that-is-at-least-32-characters-long';
process.env.CORS_ORIGINS = 'http://localhost:5173';
process.env.LOG_CONSOLE_ONLY = 'true';
process.env.LOG_LEVEL = 'error'; // keep test output readable

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../app');
const { connectDatabase } = require('../config/db');
const { UPLOAD_DIRECTORY } = require('../middleware/uploadProfilePicture');

// Smallest valid PNG (1x1 pixel), so we don't need image files in the repo
const TINY_PNG = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64'
);

const sampleEmployee = (overrides = {}) => ({
    first_name: 'Ash',
    last_name: 'Ketchum',
    email: 'ash@example.com',
    position: 'Software Engineer',
    salary: 85000,
    date_of_joining: '2024-01-15',
    department: 'Engineering',
    ...overrides,
});

// Signs up + logs in a user and returns their bearer token
async function createUserToken(username) {
    const credentials = { username, email: `${username}@example.com`, password: 'Str0ng!Passw0rd' };
    await request(app).post('/api/v1/user/signup').send(credentials).expect(201);
    const loginResponse = await request(app).post('/api/v1/user/login').send({ username, password: credentials.password }).expect(200);
    return `Bearer ${loginResponse.body.token}`;
}

let ownerToken;
let strangerToken;
let engineerId;

before(async () => {
    await connectDatabase();
    await mongoose.connection.dropDatabase(); // start clean every run
    ownerToken = await createUserToken('ownerUser');
    strangerToken = await createUserToken('strangerUser');

    const engineer = await request(app).post('/api/v1/emp/employees').set('Authorization', ownerToken).send(sampleEmployee()).expect(201);
    engineerId = engineer.body.employee_id;
    await request(app).post('/api/v1/emp/employees').set('Authorization', ownerToken)
        .send(sampleEmployee({ email: 'misty@example.com', first_name: 'Misty', position: 'Designer', department: 'Design' })).expect(201);
    // The stranger has an Engineering employee too: it must never show up in the owner's search
    await request(app).post('/api/v1/emp/employees').set('Authorization', strangerToken)
        .send(sampleEmployee({ email: 'brock@example.com', first_name: 'Brock' })).expect(201);
});

after(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
});

test('health check reports the assignment 2 database as connected', async () => {
    const response = await request(app).get('/health').expect(200);
    assert.equal(response.body.database, 'connected');
});

test('CORS: allowed origin gets the header, unknown origin does not', async () => {
    const allowed = await request(app).options('/api/v1/emp/employees')
        .set('Origin', 'http://localhost:5173').set('Access-Control-Request-Method', 'GET');
    assert.equal(allowed.headers['access-control-allow-origin'], 'http://localhost:5173');

    const blocked = await request(app).get('/health').set('Origin', 'http://evil.example');
    assert.equal(blocked.headers['access-control-allow-origin'], undefined);
});

test('search: partial, case-insensitive, owner-only', async () => {
    const response = await request(app).get('/api/v1/emp/employees/search?department=engin').set('Authorization', ownerToken).expect(200);
    assert.equal(response.body.count, 1);
    assert.equal(response.body.employees[0].first_name, 'Ash'); // not the stranger's Brock
});

test('search: department AND position must both match', async () => {
    const response = await request(app).get('/api/v1/emp/employees/search?department=Engineering&position=designer').set('Authorization', ownerToken).expect(200);
    assert.equal(response.body.count, 0);
});

test('search: regex characters are treated as plain text', async () => {
    const response = await request(app).get('/api/v1/emp/employees/search?position=.*').set('Authorization', ownerToken).expect(200);
    assert.equal(response.body.count, 0);
});

test('search: needs a term, rejects unknown params, needs a token', async () => {
    await request(app).get('/api/v1/emp/employees/search').set('Authorization', ownerToken).expect(400);
    await request(app).get('/api/v1/emp/employees/search?salary=1').set('Authorization', ownerToken).expect(400);
    await request(app).get('/api/v1/emp/employees/search?department=Design').expect(401);
});

test('upload: owner can upload a PNG and it is served from /uploads', async () => {
    const response = await request(app).post(`/api/v1/emp/employees/${engineerId}/picture`)
        .set('Authorization', ownerToken)
        .attach('profile_picture', TINY_PNG, { filename: 'ash.png', contentType: 'image/png' })
        .expect(200);
    const pictureUrl = response.body.employee.profile_picture_url;
    assert.match(pictureUrl, /^\/uploads\/[0-9a-f-]{36}\.png$/);

    const image = await request(app).get(pictureUrl).expect(200);
    assert.equal(image.headers['cross-origin-resource-policy'], 'cross-origin');
});

test('upload: replacing a picture deletes the old file', async () => {
    const before = await request(app).get(`/api/v1/emp/employees/${engineerId}`).set('Authorization', ownerToken);
    const oldFile = path.join(UPLOAD_DIRECTORY, before.body.employee.profile_picture);
    assert.ok(fs.existsSync(oldFile));

    await request(app).post(`/api/v1/emp/employees/${engineerId}/picture`).set('Authorization', ownerToken)
        .attach('profile_picture', TINY_PNG, { filename: 'new.png', contentType: 'image/png' }).expect(200);
    assert.equal(fs.existsSync(oldFile), false);
});

test('upload: another user gets 403 and nothing is written', async () => {
    const filesBefore = fs.readdirSync(UPLOAD_DIRECTORY).length;
    await request(app).post(`/api/v1/emp/employees/${engineerId}/picture`).set('Authorization', strangerToken)
        .attach('profile_picture', TINY_PNG, { filename: 'x.png', contentType: 'image/png' }).expect(403);
    assert.equal(fs.readdirSync(UPLOAD_DIRECTORY).length, filesBefore);
});

test('upload: wrong type, fake image, missing file and oversize are rejected', async () => {
    const url = `/api/v1/emp/employees/${engineerId}/picture`;
    await request(app).post(url).set('Authorization', ownerToken)
        .attach('profile_picture', Buffer.from('hello'), { filename: 'a.txt', contentType: 'text/plain' }).expect(400);
    // Claims to be a PNG but isn't: caught by the magic-number check
    await request(app).post(url).set('Authorization', ownerToken)
        .attach('profile_picture', Buffer.from('<script>alert(1)</script>'), { filename: 'a.png', contentType: 'image/png' }).expect(400);
    await request(app).post(url).set('Authorization', ownerToken).send({}).expect(400);
    const threeMegabytes = Buffer.concat([TINY_PNG, Buffer.alloc(3 * 1024 * 1024)]);
    await request(app).post(url).set('Authorization', ownerToken)
        .attach('profile_picture', threeMegabytes, { filename: 'big.png', contentType: 'image/png' }).expect(413);
});

test('delete: removes the employee and its picture file', async () => {
    const employee = await request(app).get(`/api/v1/emp/employees/${engineerId}`).set('Authorization', ownerToken);
    const pictureFile = path.join(UPLOAD_DIRECTORY, employee.body.employee.profile_picture);
    await request(app).delete(`/api/v1/emp/employees?eid=${engineerId}`).set('Authorization', ownerToken).expect(204);
    assert.equal(fs.existsSync(pictureFile), false);
});

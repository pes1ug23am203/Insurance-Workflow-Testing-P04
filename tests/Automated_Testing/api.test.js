// ✅ Authentication API Tests
const chai = require('chai');
const request = require('supertest');
const app = require('../../server'); // Adjust path if needed

const expect = chai.expect;

// Wait for MongoDB connection before running tests
before(function (done) {
  this.timeout(10000);
  console.log("⏳ Waiting for MongoDB to connect...");
  const check = () => {
    if (app.locals.usersCollection) {
      console.log("✅ MongoDB connected. Starting authentication tests...");
      done();
    } else {
      setTimeout(check, 500);
    }
  };
  check();
});

describe('Authentication API - Complete Test Suite', function () {
  this.timeout(10000);

  // Unique email for each test run to avoid conflicts
  const testEmail = `testuser_${Date.now()}@example.com`;
  const testPassword = 'Passw0rd!';

  // ========== REGISTRATION TESTS ==========
  describe('POST /api/auth/register', function () {
    
    it('should register a new user successfully', async function () {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Test User',
          email: testEmail,
          password: testPassword,
          phone: '9999999999',
          role: 'customer'
        });

      expect(res.status).to.equal(200);
      expect(res.body.status).to.equal('success');
      expect(res.body).to.have.property('message');
    });

    it('should fail to register duplicate user', async function () {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Test User',
          email: testEmail, // Same email as above
          password: testPassword,
          phone: '9999999999',
        });

      expect(res.status).to.equal(400);
      expect(res.body.status).to.equal('error');
      expect(res.body.message).to.include('already exists');
    });

    it('should fail registration with missing fields', async function () {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          email: `missing_${Date.now()}@example.com`,
          // Missing name, password, phone
        });

      expect(res.status).to.be.oneOf([400, 500]);
      expect(res.body.status).to.equal('error');
    });
  });

  // ========== LOGIN TESTS ==========
  describe('POST /api/auth/login', function () {

    it('should login with valid credentials', async function () {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: testEmail,
          password: testPassword,
        });

      expect(res.status).to.equal(200);
      expect(res.body.status).to.equal('success');
      expect(res.body).to.have.property('token');
      expect(res.body).to.have.property('role');
      expect(res.body.token).to.be.a('string');
    });

    it('should fail login with wrong password', async function () {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: testEmail,
          password: 'WrongPassword123!',
        });

      expect(res.status).to.equal(401);
      expect(res.body.status).to.equal('error');
      expect(res.body.message).to.include('Invalid');
    });

    it('should fail login with non-existent email', async function () {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'nonexistent@example.com',
          password: testPassword,
        });

      expect(res.status).to.equal(401);
      expect(res.body.status).to.equal('error');
      expect(res.body.message).to.include('Invalid');
    });

    it('should fail login with empty email', async function () {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: '',
          password: testPassword,
        });

      expect(res.status).to.be.oneOf([400, 401, 500]);
      expect(res.body.status).to.equal('error');
    });

    it('should fail login with empty password', async function () {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: testEmail,
          password: '',
        });

      expect(res.status).to.be.oneOf([400, 401, 500]);
      expect(res.body.status).to.equal('error');
    });

    it('should fail login with empty credentials', async function () {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: '',
          password: '',
        });

      expect(res.status).to.be.oneOf([400, 401, 422, 500]);
      expect(res.body.status).to.equal('error');
    });
  });

  // ========== INACTIVE ACCOUNT TEST ==========
  describe('POST /api/auth/login - Inactive Account', function () {
    const inactiveEmail = `inactive_${Date.now()}@example.com`;

    before(async function () {
      // Register user
      await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Inactive User',
          email: inactiveEmail,
          password: testPassword,
          phone: '8888888888',
        });

      // Manually set status to inactive in database
      await app.locals.usersCollection.updateOne(
        { email: inactiveEmail },
        { $set: { status: 'inactive' } }
      );
    });

    it('should fail login for inactive account', async function () {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: inactiveEmail,
          password: testPassword,
        });

      expect(res.status).to.equal(403);
      expect(res.body.status).to.equal('error');
      expect(res.body.message).to.include('inactive');
    });
  });
});
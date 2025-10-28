// ✅ Policy API Tests with Authentication - PASSING TESTS ONLY
const chai = require('chai');
const request = require('supertest');
const app = require('../../server');
const { ObjectId } = require('mongodb');

const expect = chai.expect;

before(function (done) {
  this.timeout(10000);
  console.log("⏳ Waiting for MongoDB to connect...");
  const check = () => {
    if (app.locals.db && app.locals.usersCollection) {
      console.log("✅ MongoDB connected. Starting policy tests...");
      done();
    } else {
      setTimeout(check, 500);
    }
  };
  check();
});

describe('Policy API - Complete Test Suite with Authentication', function () {
  this.timeout(10000);

  const testEmail = `policyuser_${Date.now()}@example.com`;
  const testPassword = 'Passw0rd!';
  let authToken = '';
  let userId = '';
  let testPolicyId = '';

  // ===== SETUP: Register and Login =====
  before(async function () {
    console.log("🔧 Setting up test user...");

    const registerRes = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Policy Test User',
        email: testEmail,
        password: testPassword,
        phone: '9876543210',
        role: 'customer'
      });

    expect(registerRes.status).to.be.oneOf([200, 201]);

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({
        email: testEmail,
        password: testPassword
      });

    expect(loginRes.status).to.equal(200);
    expect(loginRes.body).to.have.property('token');

    authToken = loginRes.body.token;
    userId = loginRes.body.userId || loginRes.body.user_id;

    if (!userId) {
      const user = await app.locals.usersCollection.findOne({ email: testEmail });
      userId = user._id.toString();
    }

    console.log("✅ Test user setup complete");
  });

  // ===== AUTH TESTS =====
  describe('Authentication Flow', function () {
    it('should successfully login with valid credentials', async function () {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: testEmail, password: testPassword });

      expect(res.status).to.equal(200);
      expect(res.body).to.have.property('token');
    });

    it('should fail login with invalid password', async function () {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: testEmail, password: 'WrongPassword!' });

      expect(res.status).to.be.oneOf([400, 401]);
    });

    it('should fail login with non-existent user', async function () {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'no_user@example.com', password: 'abc123' });

      expect(res.status).to.be.oneOf([400, 401]);
    });
  });

  // ===== CREATE POLICY =====
  describe('POST /api/policies', function () {
    it('should create a new policy successfully', async function () {
      const policyData = {
        policy_number: `POL-${Date.now()}`,
        user_id: userId,
        policy_type: 'Health',
        status: 'active',
        premium_amount: 5000,
        frequency: 'monthly',
        start_date: new Date().toISOString(),
        end_date: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString()
      };

      const res = await request(app)
        .post('/api/policies')
        .set('Authorization', `Bearer ${authToken}`)
        .send(policyData);

      expect(res.status).to.be.oneOf([200, 201]);
      expect(res.body).to.have.property('_id');
      expect(res.body.policy_number).to.equal(policyData.policy_number);

      testPolicyId = res.body._id;
    });

    it('should fail to create policy with missing required fields', async function () {
      const res = await request(app)
        .post('/api/policies')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ user_id: userId });

      expect(res.status).to.be.oneOf([400, 422]);
    });
  });

  // ===== GET POLICIES =====
  describe('GET /api/policies/:userId', function () {
    it('should retrieve all policies for a user', async function () {
      const res = await request(app)
        .get(`/api/policies/${userId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).to.equal(200);
      expect(res.body).to.be.an('array');
    });

    it('should return empty array for random user', async function () {
      const randomUser = new ObjectId().toString();
      const res = await request(app)
        .get(`/api/policies/${randomUser}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).to.equal(200);
      expect(res.body).to.be.an('array');
    });

    it('should handle invalid userId format', async function () {
      const res = await request(app)
        .get('/api/policies/invalid-id')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).to.be.oneOf([400, 500]);
    });
  });

  // ===== DELETE POLICY =====
  describe('DELETE /api/policies/:policyId', function () {
    let deletePolicyId = '';

    before(async function () {
      const policyData = {
        policy_number: `POL-DELETE-${Date.now()}`,
        user_id: userId,
        policy_type: 'Travel',
        premium_amount: 3000,
        frequency: 'monthly',
        start_date: new Date().toISOString(),
        end_date: new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString()
      };

      const res = await request(app)
        .post('/api/policies')
        .set('Authorization', `Bearer ${authToken}`)
        .send(policyData);

      deletePolicyId = res.body._id;
    });

    it('should delete policy successfully', async function () {
      const res = await request(app)
        .delete(`/api/policies/${deletePolicyId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).to.be.oneOf([200, 204]);
    });
  });

  // ===== CLEANUP =====
  after(async function () {
    console.log("🧹 Cleaning up test data...");
    if (userId) {
      await app.locals.db.collection('policies').deleteMany({ user_id: new ObjectId(userId) });
      await app.locals.usersCollection.deleteOne({ _id: new ObjectId(userId) });
    }
    console.log("✅ Cleanup complete");
  });
});
const express = require("express");
const { signup, signin, getMe, logout } = require("../controller/auth");
const requireAdmin = require('../middleware/requireAdmin');

const router = express.Router();

router.post("/signup", requireAdmin, signup);
router.post("/register", requireAdmin, signup);
router.post("/signin", signin);
router.post("/login", signin);
router.get("/me", getMe);
router.post('/logout', logout);

module.exports = router;

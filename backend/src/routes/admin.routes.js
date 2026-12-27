// Routes /api/admin (admin role only).
const router = require("express").Router();
const { allowIfLoggedin, grantAccess } = require("../middleware/auth");
const admin = require("../controllers/admin.controller");

router.use(allowIfLoggedin);

router.get("/users", grantAccess("readAny", "profile"), admin.listUsers);

module.exports = router;

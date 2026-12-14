const express = require("express");
const { verifyToken, verifyAdmin } = require("../middleware/auth");
const adminController = require("../controllers/adminController");

const router = express.Router();

router.get("/salesOrderSummary", verifyToken, verifyAdmin, adminController.getSaleOrderSummary);

module.exports = router;

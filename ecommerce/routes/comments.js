const express = require("express");
const { verifyToken } = require("../middleware/auth");
const reviewController = require("../controllers/reviewController");

const router = express.Router();

router.post("/create", verifyToken, reviewController.createComment);
router.delete("/delete", verifyToken, reviewController.removeComment);
router.delete("/delete/:id", verifyToken, reviewController.removeComment);

module.exports = router;

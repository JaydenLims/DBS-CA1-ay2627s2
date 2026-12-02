const express = require("express");
const { verifyToken } = require("../middleware/auth");
const reviewController = require("../controllers/reviewController");

const router = express.Router();

router.post("/create", verifyToken, reviewController.create);
router.get("/retrieve/all", verifyToken, reviewController.retrieveAll);
router.put("/update", verifyToken, reviewController.update);
router.put("/update/:id", verifyToken, reviewController.update);
router.delete("/delete", verifyToken, reviewController.remove);
router.delete("/delete/:id", verifyToken, reviewController.remove);

module.exports = router;

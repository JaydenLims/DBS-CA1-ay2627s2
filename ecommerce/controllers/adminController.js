const adminModel = require("../models/adminModel");

const getSaleOrderSummary = async (req, res) => {
  try {
    const result = await adminModel.getSaleOrderSummary({
      startDate: req.query.startDate || null,
      endDate: req.query.endDate || null,
      productCategory: req.query.productCategory || null,
      gender: req.query.genderFilter || null,
      status: req.query.statusFilter || null,
      sortBy: req.query.sortBy || "order_date",
      ageGroup: req.query.ageGroup || null,
    });
    return res.json({ success: true, ...result });
  } catch (err) {
    console.error(err);
    if (["P0001", "22P02", "22007", "22008"].includes(err.code)) {
      return res.status(400).json({ success: false, message: err.message });
    }
    return res.status(500).json({ success: false, message: "Unable to load sales order summary." });
  }
};

module.exports = { getSaleOrderSummary };

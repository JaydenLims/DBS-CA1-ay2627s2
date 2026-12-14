const { query } = require("../config/database");

const getSaleOrderSummary = async (filters) => {
  const result = await query(
    `SELECT public.get_sale_order_summary(
       $1::DATE, $2::DATE, $3::TEXT, $4::TEXT, $5::TEXT, $6::TEXT, $7::TEXT
     ) AS result`,
    [
      filters.startDate,
      filters.endDate,
      filters.productCategory,
      filters.gender,
      filters.status,
      filters.sortBy,
      filters.ageGroup,
    ]
  );
  return result.rows[0].result;
};

module.exports = { getSaleOrderSummary };

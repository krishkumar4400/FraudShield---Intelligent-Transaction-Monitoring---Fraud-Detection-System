const mongoose = require("mongoose");
const { Schema, model } = mongoose;

// Customer profile: sumAmount/txnCount se average nikalta hai.
// $inc atomic hai, isliye multiple pods safely update kar sakte hain.
const Customer = model(
  "Customer",
  new Schema({
    customerId: { type: String, unique: true, index: true },
    homeCity: String,
    sumAmount: { type: Number, default: 0 },
    txnCount: { type: Number, default: 0 },
    nightTxns: { type: Number, default: 0 },
  }),
);

const txnSchema = new Schema({
  customerId: { type: String, index: true },
  amount: Number,
  city: String,
  lat: Number,
  lng: Number,
  beneficiary: String,
  timestamp: Date,
  score: Number,
  riskLevel: String, // LOW | MEDIUM | HIGH | CRITICAL
  reasons: [String],
  status: { type: String, default: "ALLOWED" }, // ALLOWED | REVIEW | HELD | SAFE | CONFIRMED_FRAUD
});
txnSchema.index({ customerId: 1, timestamp: -1 });
txnSchema.index({ status: 1 });
txnSchema.index({ customerId: 1, beneficiary: 1 }); // beneficiary lookup tez karne ke liye

const Txn = model("Transaction", txnSchema);

// Admin-editable thresholds
const Config = model(
  "Config",
  new Schema({
    key: { type: String, unique: true },
    values: Schema.Types.Mixed,
  }),
);

module.exports = { Customer, Txn, Config };

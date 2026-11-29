const mongoose = require('mongoose');

const uri = "mongodb://yafstorr_db_user:CvtsHsuUK03qNkuK@ac-j8rbqod-shard-00-00.s7rtllw.mongodb.net:27017,ac-j8rbqod-shard-00-01.s7rtllw.mongodb.net:27017,ac-j8rbqod-shard-00-02.s7rtllw.mongodb.net:27017/zemen_atlas?ssl=true&authSource=admin&retryWrites=true&w=majority";

mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 })
  .then(() => console.log("Connected successfully!"))
  .catch(err => console.error("Connection error:", err.message))
  .finally(() => mongoose.disconnect());

import app from "./src/app.js";

<<<<<<< HEAD
const PORT = process.env.PORT || 5004;
=======
const PORT = process.env.PORT || 5003;
>>>>>>> e3cb03d6e4b238e8cc56fa071a0a041a7c15eacf

app.listen(PORT, () => {
  console.log(`LabProof API running on port ${PORT}`);
});
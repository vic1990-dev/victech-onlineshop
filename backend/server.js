const express = require("express");
const mongoose = require("mongoose");
const multer = require("multer");
const sharp = require("sharp");
const path = require("path");
const fs = require("fs");
const cors = require("cors"); // ✅ add cors

const app = express();
app.use(express.json());
app.use(cors()); // ✅ allow frontend requests
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// ====== MongoDB Connection ======
mongoose.connect("mongodb://localhost:27017/victech")
  .then(() => console.log("MongoDB connected"))
  .catch((err) => console.error(err));

// ====== Product Schema ======
const productSchema = new mongoose.Schema({
  name: { type: String, required: true },
  price: { type: Number, required: true },
  specs: { type: Object, default: {} },
  image: { type: String },
});

const Product = mongoose.model("Product", productSchema);

// ====== Multer Config ======
const storage = multer.memoryStorage(); // store image in memory
const upload = multer({ storage });

// Ensure uploads folder exists
const uploadFolder = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadFolder)) fs.mkdirSync(uploadFolder);

// ====== Helper Functions ======

// Parse price safely
const parsePrice = (priceStr) => {
  if (typeof priceStr === "number") return priceStr;
  return Number(priceStr.toString().replace(/[^0-9.]/g, "")); // remove currency symbols & commas
};

// ====== Routes ======

// Get all products
app.get("/api/products", async (req, res) => {
  try {
    const products = await Product.find({});
    res.json(products);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch products", details: err.message });
  }
});

// Add a new product
app.post("/api/products", upload.single("image"), async (req, res) => {
  try {
    const { name, price, specs } = req.body;

    let imageName = "";
    if (req.file) {
      imageName = Date.now() + "-" + req.file.originalname;
      await sharp(req.file.buffer)
        .resize({ width: 600, height: 600, fit: "cover" }) // auto resize
        .toFile(path.join(uploadFolder, imageName));
    }

    const newProduct = new Product({
      name,
      price: parsePrice(price),
      specs: specs ? JSON.parse(specs) : {},
      image: imageName,
    });

    await newProduct.save();
    res.status(201).json({ message: "Product uploaded successfully!", product: newProduct });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to upload product", details: err.message });
  }
});

// Update product
app.put("/api/products/:id", upload.single("image"), async (req, res) => {
  try {
    const { name, price, specs } = req.body;
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ error: "Product not found" });

    if (req.file) {
      // Delete old image
      if (product.image) fs.unlinkSync(path.join(uploadFolder, product.image));

      const imageName = Date.now() + "-" + req.file.originalname;
      await sharp(req.file.buffer)
        .resize({ width: 600, height: 600, fit: "cover" })
        .toFile(path.join(uploadFolder, imageName));
      product.image = imageName;
    }

    product.name = name || product.name;
    if (price) product.price = parsePrice(price);
    product.specs = specs ? JSON.parse(specs) : product.specs;

    await product.save();
    res.json({ message: "Product updated!", product });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update product", details: err.message });
  }
});

// Delete product
app.delete("/api/products/:id", async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ error: "Product not found" });

    if (product.image) fs.unlinkSync(path.join(uploadFolder, product.image));

    await product.deleteOne();
    res.json({ message: "Product deleted!" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to delete product", details: err.message });
  }
});

// Start server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));

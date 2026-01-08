const fs = require("fs");
const path = require("path");
const axios = require("axios");
const FormData = require("form-data");

const products = JSON.parse(
  fs.readFileSync(path.join(__dirname, "products.json"), "utf8")
);

async function uploadProducts() {
  for (const product of products) {
    try {
      const form = new FormData();

      form.append("name", product.name);
      form.append("price", product.price);
      form.append("specs", JSON.stringify(product.specs));
      form.append(
        "image",
        fs.createReadStream(path.join(__dirname, "uploads", product.image))
      );

      const res = await axios.post(
        "http://localhost:5000/api/products",
        form,
        { headers: form.getHeaders() }
      );

      console.log("✅ Uploaded:", res.data.name);
    } catch (err) {
      console.error(
        "❌ Error uploading",
        product.name,
        err.response?.data || err.message
      );
    }
  }
}

uploadProducts();

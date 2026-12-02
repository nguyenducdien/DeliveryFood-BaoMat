import Product from '../models/Product.js';
import OrderItem from '../models/OrderItem.js';
const productController = {
    getAll: async (req, res) => {
        try {
            const result = await Product.find({ is_available: true });
            res.json(result);
        } catch (err) {
            console.error(err);
            res.status(500).json({ error: "Lỗi truy vấn" });
        }
    },
    getAllAdmin: async (req, res) => {
        try {
            const result = await Product.find();
            res.json(result);
        } catch (err) {
            console.error(err);
            res.status(500).json({ error: "Lỗi truy vấn" });
        }
    },
    getFoods: async (req, res) => {
        try {
            const result = await Product.find({
                category_id: { $ne: "beverages" },
                is_available: true
            });
            res.json(result);
        } catch (err) {
            console.error(err);
            res.status(500).json({ error: "Lỗi truy vấn" });
        }
    },
    getFoodsByCategory: async (req, res) => {
        try {
            const result = await Product.find({
                category_id: req.params.category,
                is_available: true
            });
            res.json(result);
        } catch (err) {
            console.error(err);
            res.status(500).json({ error: "Lỗi truy vấn" });
        }
    },
    getBeverages: async (req, res) => {
        try {
            const result = await Product.find({
                category_id: "beverages",
                is_available: true
            });
            res.json(result);
        } catch (err) {
            console.error(err);
            res.status(500).json({ error: "Lỗi truy vấn" });
        }
    },
    getProductDetail: async (req, res) => {
        console.log(req.query);
        const result = await Product.findOne({
            _id: req.query.id,
            is_available: true
        });
        res.json(result);
    },
    getProductDetailAdmin: async (req, res) => {
        console.log(req.query);
        const result = await Product.findOne({
            _id: req.query.id
        });
        res.json(result);
    },
    search: async (req, res) => {
        console.log(req.query);
        const results = await Product.find({
            name: { $regex: req.query.keyword, $options: "i" },
            is_available: true
        });
        res.json(results);
    },
    searchAdmin: async (req, res) => {
        console.log(req.query);
        const results = await Product.find({
            name: { $regex: req.query.keyword, $options: "i" }
        });
        res.json(results);
    },
    updateProduct: async (req, res) => {
        console.log(req.params);
        const result = await Product.findOneAndUpdate(
            {
                _id: req.params.id
            },
            {
                $set: req.body
            },
            {
                new: true
            }
        );
        res.status(200).json(result);
    },
    addProduct: async (req, res) => {
        console.log(req.params);
        const result = await Product.create({
            name: req.body.name,
            category_id: req.body.name,
            description: req.body.description,
            price: req.body.price,
            image_url: req.body.image_url,
            is_available: true,
            discount_percent: req.body.discount_percent
        });
        res.status(200).json(result);
    },
    deleteProduct: async (req, res) => {
        const result = await Product.deleteOne({
            _id: req.params.id
        });
        res.status(200).json(result);
    },
    getTrending: async (req, res) => {
        const topProducts = await OrderItem.aggregate([
            {
                $lookup: {
                    from: "orders",
                    localField: "order_id",
                    foreignField: "_id",
                    as: "order"
                }
            },
            { $unwind: "$order" },

            {
                $match: { "order.status": "deliveried" }
            },

            {
                $group: {
                    _id: "$food_id",
                    totalQuantity: { $sum: "$quantity" }
                }
            },
            { $sort: { totalQuantity: -1 } },
            { $limit: 5 },
            {
                $lookup: {
                    from: "products",
                    localField: "_id",
                    foreignField: "_id",
                    as: "product"
                }
            },
            {
                $unwind: "$product"
            }
        ]);


        res.status(200).json(topProducts);
    },
}
export default productController;
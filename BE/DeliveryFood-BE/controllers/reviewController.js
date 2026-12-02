import { mongoose } from 'mongoose';
import Review from "../models/Review.js";
import OrderItem from '../models/OrderItem.js';
import Order from '../models/Order.js';
const reviewController = {

    getAll: async (req, res) => {
        try {

            const result = await Review.find({ food_id: req.params.id })
                .populate({
                    path: 'user_id',
                    select: 'name image_url'
                })
                .sort({ createdAt: -1 });   

            res.json(result);
        } catch (err) {
            console.error(err);
            res.status(500).json({ error: `${err}` });
        }
    },
    addReview: async (req, res) => {
        try {
            const isReviewed = await Review.findOne({ 
                user_id: req.user._id,
                food_id: req.params.id
            });
            if (isReviewed) return reviewController.updateReview(req, res);


            const orders = await Order.find({ user_id: req.user._id, status: "deliveried"});
            console.log(orders);
            const orderIds = orders.map(o => o._id);
            const hasBought = await OrderItem.exists({
                order_id: { $in: orderIds },
                food_id: req.params.id
            });
            if (!hasBought) {
                return res.status(403).json({ message: 'Bạn chưa mua sản phẩm này nên không thể đánh giá.' });
            }


            const result = await Review.create({
                user_id: req.user._id,
                food_id: req.params.id,
                rating: req.body.rating,
                comment: req.body.comment
            })
            res.status(200).json(result);
        } catch (err) {
            console.error(err);
            res.status(500).json({ error: `${err}` });
        }
    },
    updateReview: async (req, res) => {
        try {
            console.log(req.params);
            const result = await Review.findOneAndUpdate(
                {
                user_id: req.user._id,
                food_id: req.params.id
                },
                {
                    $set : req.body
                },
                {
                    new: true
                });
            res.status(200).json(result);
        } catch (err) {
            console.error(err);
            res.status(500).json({ error: `${err}` });
        }
    },
    deleteReview: async (req, res) => {
        try {
            console.log(req.params);
            const result =
                await Review.findOneAndDelete({
                    user_id: req.user._id,
                    food_id: req.params.id
                });
            res.status(200).json(result);
        } catch (err) {
            console.error(err);
            res.status(500).json({ error: `${err}` });
        }
    },
}
export default reviewController;
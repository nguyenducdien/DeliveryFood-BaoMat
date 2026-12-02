import { mongoose } from 'mongoose';
import Favorite from '../models/Favorite.js';
const favouriteController = {
    getAll: async (req, res) => {
        try {
            const favouriteList =
                await Favorite.find({ user_id: req.user._id })
                    .populate({
                        path: 'food_id',
                        select: 'name price image_url is_available discount_percent'
                    });
            res.json(favouriteList);
        } catch (err) {
            console.error(err);
            res.status(500).json({ error: `${err}` });
        }
    },
    addFavourite: async (req, res) => {
        try {
            console.log(req.params);
            const result = await Favorite.create({
                user_id: req.user._id,
                food_id: req.params.id
            })
            res.status(200).json(result);
        } catch (err) {
            console.error(err);
            res.status(500).json({ error: `${err}` });
        }
    },
    deleteFavourite: async (req, res) => {
        try {
            console.log(req.params);
            const result =
                await Favorite.findOneAndDelete({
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
export default favouriteController;
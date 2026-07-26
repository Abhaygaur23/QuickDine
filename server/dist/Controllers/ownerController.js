import { Restaurant } from "../models/Restaurants.js";
import { v2 as cloudinary } from 'cloudinary';
import { Booking } from "../models/Booking.js";
// Helper function to upload buffer to Cloudinary
const uploadToCloudinary = (fileBuffer) => {
    return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream({ folder: "QuickDine" }, (error, result) => {
            if (error)
                return reject(error);
            if (!result)
                return reject(new Error("Upload failed"));
            resolve({ secure_url: result.secure_url });
        });
        stream.end(fileBuffer);
    });
};
// Get owner's restaurant
// GET /api/owner/restaurant
export const getOwnerRestaurant = async (req, res) => {
    try {
        const restaurant = await Restaurant.findOne({ owner: req.user?._id });
        if (!restaurant) {
            res.status(200).json(null);
            return;
        }
        res.json(restaurant);
    }
    catch (error) {
        console.error(error);
        res.status(400).json({ message: error.message });
    }
};
// Create owner's restaurant (submitted to pending)
// POST /api/owner/restaurant
export const createOwnerRestaurant = async (req, res) => {
    try {
        const existing = await Restaurant.findOne({ owner: req.user?._id });
        if (existing) {
            res.status(400).json({ message: "You already have a restaurant registered" });
            return;
        }
        const { name, description, cuisine, priceRange, location, address, chef, tags, availableSlots, totalSeats } = req.body;
        if (!name || !description || !cuisine || !priceRange || !location || !address || !chef) {
            res.status(400).json({ message: "Please provide all required fields" });
            return;
        }
        // Generate slug from name
        const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)+/g, "");
        const slugExists = await Restaurant.findOne({ slug });
        if (slugExists) {
            res.status(400).json({ message: "A restaurant with this name already exists" });
            return;
        }
        if (!name || !description || !cuisine || !priceRange || !location || !address || !chef) {
            res.status(400).json({ message: "Please provide all required fields" });
            return;
        }
        // Handle image
        let imageUrl = "";
        if (req.file) {
            const result = await uploadToCloudinary(req.file.buffer);
            imageUrl = result.secure_url;
        }
        // Setup parsed tags and slots
        const parsedTags = typeof tags === "string" ? tags.split(",").map((t) => t.trim()) : tags || [];
        const parsedSlots = typeof availableSlots === "string" ? availableSlots.split(",").map((s) => s.trim()) : availableSlots || ["17:00", "18:00", "19:00", "20:00", "21:00"];
        const restaurant = await Restaurant.create({
            name,
            slug,
            description,
            cuisine,
            priceRange,
            location,
            address,
            chef,
            image: imageUrl,
            tags: parsedTags,
            availableSlots: parsedSlots,
            totalSeats: totalSeats ? Number(totalSeats) : 20,
            owner: req.user?._id,
            status: "pending"
        });
        res.status(201).json(restaurant);
    }
    catch (error) {
        console.error(error);
        res.status(400).json({ message: error.message });
    }
};
// Update owner's restaurant
// PUT /api/owner/restaurant
export const updateOwnerRestaurant = async (req, res) => {
    try {
        const restaurant = await Restaurant.findOne({ owner: req.user?._id });
        if (!restaurant) {
            res.status(404).json({ message: "Restaurant profile not found" });
            return;
        }
        const { name, description, cuisine, priceRange, location, address, chef, tags, availableSlots, totalSeats } = req.body;
        if (name)
            restaurant.name = name;
        if (description)
            restaurant.description = description;
        if (cuisine)
            restaurant.cuisine = cuisine;
        if (priceRange)
            restaurant.priceRange = priceRange;
        if (location)
            restaurant.location = location;
        if (address)
            restaurant.address = address;
        if (chef)
            restaurant.chef = chef;
        if (totalSeats)
            restaurant.totalSeats = Number(totalSeats);
        if (tags) {
            restaurant.tags = typeof tags === "string" ? tags.split(",").map((t) => t.trim()) : tags;
        }
        if (availableSlots) {
            restaurant.availableSlots = typeof availableSlots === "string" ? availableSlots.split(",").map((s) => s.trim()) : availableSlots;
        }
        // Handle new image upload if any
        if (req.file) {
            const result = await uploadToCloudinary(req.file.buffer);
            restaurant.image = result.secure_url;
        }
        const updated = await restaurant.save();
        res.json(updated);
    }
    catch (error) {
        console.error(error);
        res.status(400).json({ message: error.message });
    }
};
// Get bookings for owner's restaurant
// GET /api/owner/bookings
export const getOwnerBookings = async (req, res) => {
    try {
        const restaurants = await Restaurant.find({ owner: req.user?._id });
        if (!restaurants.length) {
            res.status(404).json({ message: "Restaurant profile not found" });
            return;
        }
        const restaurantIds = restaurants.map((restaurant) => restaurant._id);
        const bookings = await Booking.find({ restaurant: { $in: restaurantIds } })
            .populate("user", "name email phone")
            .populate("restaurant", "name")
            .sort({ date: -1, time: -1 });
        res.json(bookings);
    }
    catch (error) {
        console.error(error);
        res.status(400).json({ message: error.message });
    }
};
// Update status of a booking for owner's restaurant
// PUT /api/owner/bookings/:id/status
export const updateBookingStatus = async (req, res) => {
    try {
        const { status } = req.body;
        if (!status || !["confirmed", "cancelled", "completed"].includes(status)) {
            res.status(400).json({ message: "Please enter a valid booking status" });
            return;
        }
        const booking = await Booking.findById(req.params.id);
        if (!booking) {
            res.status(404).json({ message: "Booking not found" });
            return;
        }
        const restaurants = await Restaurant.find({ owner: req.user?._id });
        const isOwnerRestaurant = restaurants.some((restaurant) => restaurant._id.toString() === booking.restaurant.toString());
        if (!isOwnerRestaurant) {
            res.status(401).json({ message: "Not authorized to manage this booking" });
            return;
        }
        booking.status = status;
        await booking.save();
        res.json(booking);
    }
    catch (error) {
        console.error(error);
        res.status(400).json({ message: error.message });
    }
};

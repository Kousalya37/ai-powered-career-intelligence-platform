const mongoose = require("mongoose");
const Job = require("../models/Job");
const PlacementDrive = require("../models/PlacementDrive");
const Notification = require("../models/Notifications");

// Get automatic job/drive notifications and saved notifications
exports.getNotifications = async (req, res) => {
  try {
    const userId = req.user.id;
    const now = new Date();

    const recentDate = new Date();
    recentDate.setDate(recentDate.getDate() - 7);

    const [jobs, drives, savedNotifications] = await Promise.all([
      Job.find().sort({ postedAt: -1 }).lean(),

      PlacementDrive.find({ active: true })
        .sort({ driveDate: 1 })
        .lean(),

      Notification.find({ userId })
        .sort({ createdAt: -1 })
        .lean()
    ]);

    const notifications = [];

    // Automatic job notifications
    jobs.forEach((job) => {
      const deadline = job.applicationDeadline
        ? new Date(job.applicationDeadline)
        : null;

      let status = "recent";

      if (deadline && deadline < now) {
        status = "expired";
      } else if (job.postedAt >= recentDate) {
        status = "recent";
      } else {
        status = "upcoming";
      }

      notifications.push({
        id: String(job._id),
        _id: String(job._id),
        type: "job",
        title: job.title,
        message: `${job.company} is hiring for ${job.title}`,
        company: job.company,
        date: job.postedAt,
        createdAt: job.postedAt,
        deadline,
        status,
        applyUrl: job.applyUrl,
        link: job.applyUrl,
        isRead: false,
        source: "automatic"
      });
    });

    // Automatic placement drive notifications
    drives.forEach((drive) => {
      const deadline = new Date(drive.registrationDeadline);
      const driveDate = new Date(drive.driveDate);

      let status;

      if (deadline < now || driveDate < now) {
        status = "expired";
      } else if (deadline - now <= 3 * 24 * 60 * 60 * 1000) {
        status = "closing-soon";
      } else {
        status = "upcoming";
      }

      notifications.push({
        id: String(drive._id),
        _id: String(drive._id),
        type: "drive",
        title: drive.role,
        message: `${drive.company} placement drive`,
        company: drive.company,
        date: drive.driveDate,
        createdAt: drive.createdAt || drive.driveDate,
        deadline,
        status,
        applyUrl: drive.applyLink,
        link: drive.applyLink,
        isRead: false,
        source: "automatic"
      });
    });

    // Saved user notifications
    savedNotifications.forEach((item) => {
      notifications.push({
        id: String(item._id),
        _id: String(item._id),
        title: item.title,
        message: item.message,
        type: item.type,
        createdAt: item.createdAt,
        date: item.createdAt,
        link: item.link,
        isRead: item.isRead,
        status: "saved",
        source: "saved"
      });
    });

    notifications.sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    );

    return res.status(200).json({
      success: true,
      count: notifications.length,
      notifications
    });
  } catch (error) {
    console.error("Notification error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load notifications"
    });
  }
};

// Mark one saved notification as read
exports.markAsRead = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid notification ID" });
    }

    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.id },
      { isRead: true },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({ message: "Notification not found" });
    }

    return res.json({
      success: true,
      notification
    });
  } catch (error) {
    console.error("Mark notification read error:", error);
    return res.status(500).json({ message: "Failed to update notification" });
  }
};

// Mark all saved notifications as read
exports.markAllAsRead = async (req, res) => {
  try {
    await Notification.updateMany(
      { userId: req.user.id, isRead: false },
      { isRead: true }
    );

    return res.json({
      success: true,
      message: "All notifications marked as read"
    });
  } catch (error) {
    console.error("Mark all read error:", error);
    return res.status(500).json({ message: "Failed to update notifications" });
  }
};

// Delete one saved notification
exports.deleteNotification = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid notification ID" });
    }

    const notification = await Notification.findOneAndDelete({
      _id: req.params.id,
      userId: req.user.id
    });

    if (!notification) {
      return res.status(404).json({ message: "Notification not found" });
    }

    return res.json({
      success: true,
      message: "Notification deleted"
    });
  } catch (error) {
    console.error("Delete notification error:", error);
    return res.status(500).json({ message: "Failed to delete notification" });
  }
};

// Clear all saved notifications
exports.clearNotifications = async (req, res) => {
  try {
    await Notification.deleteMany({ userId: req.user.id });

    return res.json({
      success: true,
      message: "All notifications cleared"
    });
  } catch (error) {
    console.error("Clear notifications error:", error);
    return res.status(500).json({ message: "Failed to clear notifications" });
  }
};

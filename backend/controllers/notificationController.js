const Job = require("../models/Job");
const PlacementDrive = require("../models/PlacementDrive");

exports.getNotifications = async (req, res) => {
  try {
    const now = new Date();
    const recentDate = new Date();
    recentDate.setDate(now.getDate() - 7);

    const [jobs, drives] = await Promise.all([
      Job.find().sort({ postedAt: -1 }).lean(),
      PlacementDrive.find({ active: true })
        .sort({ driveDate: 1 })
        .lean()
    ]);

    const notifications = [];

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
        id: job._id,
        type: "job",
        title: job.title,
        company: job.company,
        date: job.postedAt,
        deadline,
        status,
        applyUrl: job.applyUrl
      });
    });

    drives.forEach((drive) => {
      const deadline = new Date(drive.registrationDeadline);
      const driveDate = new Date(drive.driveDate);

      let status;

      if (driveDate < now) {
        status = "expired";
      } else if (deadline < now) {
        status = "expired";
      } else {
        status = "upcoming";
      }

      notifications.push({
        id: drive._id,
        type: "placement",
        title: drive.role,
        company: drive.company,
        date: drive.driveDate,
        deadline,
        status,
        applyUrl: drive.applyLink
      });
    });

    notifications.sort(
      (a, b) => new Date(b.date) - new Date(a.date)
    );

    res.json({
      success: true,
      count: notifications.length,
      notifications
    });

  } catch (error) {
    console.error("Notification error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to load notifications"
    });
  }
};

import React, { useState } from 'react';
import { Bell } from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';

const NotificationMenu = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [notifications, setNotifications] = useState([]);

  const toggleNotifications = async () => {
    const shouldOpen = !isOpen;
    setIsOpen(shouldOpen);
    if (!shouldOpen) return;

    try {
      setLoading(true);
      const response = await axios.get('/api/dashboard/notifications?limit=5');
      setNotifications(response.data.notifications || []);
    } catch (error) {
      console.error('Error fetching notifications:', error);
      toast.error(error.response?.data?.message || 'Failed to load notifications');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={toggleNotifications}
        aria-label="Notifications"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        className="relative rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700 focus:outline-none focus:ring-2 focus:ring-primary-500"
      >
        <Bell className="h-5 w-5" />
        {notifications.length > 0 && (
          <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-danger-500" />
        )}
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label="Recent notifications"
          className="absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-lg border border-gray-200 bg-white shadow-lg"
        >
          <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
            <h2 className="text-sm font-semibold text-gray-900">Recent notifications</h2>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="text-xs font-medium text-primary-600 hover:text-primary-700"
            >
              Close
            </button>
          </div>
          {loading ? (
            <p className="px-4 py-6 text-center text-sm text-gray-500">Loading notifications…</p>
          ) : notifications.length ? (
            <ul className="max-h-80 divide-y divide-gray-100 overflow-y-auto">
              {notifications.map((notification, index) => (
                <li key={notification._id || index} className="px-4 py-3">
                  <p className="break-words text-sm text-gray-800">{notification.description}</p>
                  <p className="mt-1 text-xs text-gray-500">
                    {new Date(notification.createdAt).toLocaleString()}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-4 py-6 text-center text-sm text-gray-500">No recent notifications</p>
          )}
        </div>
      )}
    </div>
  );
};

export default NotificationMenu;

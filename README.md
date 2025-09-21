# YouTube Video Management & Notes API

This project is a backend server built with **Node.js** and **Express** to manage YouTube videos, comments, notes, and event logs. It integrates with the **YouTube Data API v3** for video and comment management and supports storing notes and event logs either in **MongoDB** or local JSON files.

---

## Features

* **YouTube OAuth Integration**

  * Authenticate users via Google OAuth2.
  * Fetch user videos and update video title/description.

* **Video Comments**

  * Post comments on videos.
  * Reply to comments.
  * Fetch top-level comments with replies.
  * Delete comments.

* **Notes Management**

  * Add, delete, and fetch notes for specific videos.
  * Supports both MongoDB and local JSON storage.

* **Event Logging**

  * Log events with type and details.
  * Supports both MongoDB and local JSON storage.

* **Logout**

  * Clear OAuth tokens and session.

---

## Prerequisites

* Node.js >= 14
* MongoDB (optional, if you want to use database storage)
* Google Developer Account with YouTube API credentials

---

## Installation

1. Clone the repository:

```bash
git clone <repo-url>
cd <repo-folder>
```

2. Install dependencies:

```bash
npm install
```

3. Create a `.env` file with the following:

```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/<your-database-name>
GOOGLE_CLIENT_ID=<your-google-client-id>
GOOGLE_CLIENT_SECRET=<your-google-client-secret>
GOOGLE_REDIRECT_URI=http://localhost:5000/oauth2callback
```

> For local MongoDB, set `MONGO_URI` as above. Ensure your database is running.

4. Start the server:

```bash
npm start
```

The server will run at: `http://localhost:5000`

---

## API Endpoints

### YouTube OAuth

* `GET /auth` - Redirects to Google OAuth login.
* `GET /oauth2callback` - Handles OAuth callback and stores tokens.
* `GET /logout` - Logs out the user and removes stored tokens.

### Videos

* `GET /my-videos` - Fetch user uploaded videos.
* `POST /update-video` - Update video title and description.

**Request body:**

```json
{
  "videoId": "VIDEO_ID",
  "title": "New Title",
  "description": "New Description"
}
```

### Comments

* `POST /comment` - Add a top-level comment.
* `GET /comments/:videoId` - Fetch comments for a video (with replies).
* `POST /reply-comment` - Reply to a comment.
* `POST /delete-comment` - Delete a comment.

**Request body for reply/delete:**

```json
{
  "commentId": "COMMENT_ID",
  "replyText": "Your reply text" // only for reply
}
```

### Notes

* `GET /notes/:videoId` - Get notes for a video.
* `POST /notes` - Add a new note.

```json
{
  "videoId": "VIDEO_ID",
  "text": "Note text"
}
```

* `POST /notes/delete` - Delete a note.

```json
{
  "videoId": "VIDEO_ID",
  "noteId": "NOTE_ID"
}
```

### Event Logs

* `POST /log-event` - Log an event.

```json
{
  "eventType": "EVENT_TYPE",
  "details": "Event details"
}
```

---

## Storage

* **MongoDB**: If `MONGO_URI` is set and the connection is successful.
* **Local JSON files**: If no DB connection is available, data will be stored in:

  * `notes.json` for notes
  * `eventLogs.json` for events

---

## Project Structure

```
├─ models/
│  ├─ Note.js
│  └─ EventLog.js
├─ db.js
├─ index.js
├─ notes.json
├─ eventLogs.json
├─ package.json
└─ README.md
```

---

## Dependencies

* `express`
* `dotenv`
* `cors`
* `body-parser`
* `googleapis`
* `mongoose` (if using MongoDB)
* `fs` (built-in Node.js module)
* `path` (built-in Node.js module)

---

## Notes

* Ensure you have proper API quotas on YouTube Data API.
* Maximum results fetched for videos/comments are limited to 50 for videos and 100 for replies.
* Frontend can connect to this backend at `http://localhost:5000`.

---

## License

This project is licensed under the MIT License.

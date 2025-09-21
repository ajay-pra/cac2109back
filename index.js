require("dotenv").config();
const express = require("express");
const fs = require("fs");
const cors = require("cors");
const bodyParser = require("body-parser");
const { google } = require("googleapis");
const path = require("path");

const { isDBConnected } = require("./db");
const Note = require("./models/Note");
const EventLog = require("./models/EventLog");

const app = express();
const PORT = process.env.PORT || 5000;

const NOTES_FILE = path.join(__dirname, "notes.json");
const EVENTS_FILE = path.join(__dirname, "eventLogs.json");

app.use(cors({ origin: "http://localhost:3000" }));
app.use(bodyParser.json());

// ------------------ YouTube OAuth ------------------
const oauth2Client = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  process.env.GOOGLE_REDIRECT_URI
);

if (fs.existsSync("tokens.json")) {
  const tokens = JSON.parse(fs.readFileSync("tokens.json"));
  oauth2Client.setCredentials(tokens);
}

// ------------------ YouTube Routes ------------------
app.get("/auth", (req, res) => {
  const scopes = ["https://www.googleapis.com/auth/youtube.force-ssl"];
  const url = oauth2Client.generateAuthUrl({ access_type: "offline", scope: scopes });
  res.redirect(url);
});

app.get("/oauth2callback", async (req, res) => {
  const { code } = req.query;
  try {
    const { tokens } = await oauth2Client.getToken(code);
    oauth2Client.setCredentials(tokens);
    fs.writeFileSync("tokens.json", JSON.stringify(tokens));
    res.redirect("http://localhost:3000?auth=success");
  } catch (err) {
    res.status(500).send("Error retrieving access token: " + err.message);
  }
});

// ------------------ Videos ------------------
app.get("/my-videos", async (req, res) => {
  const youtube = google.youtube({ version: "v3", auth: oauth2Client });
  try {
    const channelResponse = await youtube.channels.list({ part: "contentDetails", mine: true });
    if (!channelResponse.data.items.length) return res.json({ success: false, error: "No channel found" });

    const uploadsPlaylistId = channelResponse.data.items[0].contentDetails.relatedPlaylists.uploads;

    const playlistResponse = await youtube.playlistItems.list({
      part: "contentDetails",
      playlistId: uploadsPlaylistId,
      maxResults: 50,
    });

    const videoIds = playlistResponse.data.items.map((v) => v.contentDetails.videoId);
    if (!videoIds.length) return res.json({ success: true, videos: [] });

    const videosResponse = await youtube.videos.list({
      part: "snippet,contentDetails,statistics",
      id: videoIds.join(","),
      maxResults: 50,
    });

    res.json({ success: true, videos: videosResponse.data.items });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post("/update-video", async (req, res) => {
  const { videoId, title, description } = req.body;
  if (!videoId || !title || !description)
    return res.status(400).json({ success: false, error: "videoId, title, and description required" });

  const youtube = google.youtube({ version: "v3", auth: oauth2Client });
  try {
    const getResponse = await youtube.videos.list({ part: "snippet", id: videoId });
    if (!getResponse.data.items.length) return res.status(404).json({ success: false, error: "Video not found" });

    const currentSnippet = getResponse.data.items[0].snippet;
    const response = await youtube.videos.update({
      part: "snippet",
      requestBody: { id: videoId, snippet: { ...currentSnippet, title, description } },
    });

    res.json({ success: true, data: response.data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ------------------ Comments ------------------
app.post("/comment", async (req, res) => {
  const { videoId, comment } = req.body;
  const youtube = google.youtube({ version: "v3", auth: oauth2Client });

  try {
    const response = await youtube.commentThreads.insert({
      part: "snippet",
      requestBody: { snippet: { videoId, topLevelComment: { snippet: { textOriginal: comment } } } },
    });
    res.json({ success: true, data: response.data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get("/comments/:videoId", async (req, res) => {
  const { videoId } = req.params;
  const youtube = google.youtube({ version: "v3", auth: oauth2Client });

  try {
    const threadsResponse = await youtube.commentThreads.list({
      part: "snippet",
      videoId,
      maxResults: 50,
      order: "relevance",
    });

    const threads = threadsResponse.data.items;

    for (let thread of threads) {
      const totalReplies = thread.snippet.totalReplyCount;
      if (totalReplies > 0) {
        const topCommentId = thread.snippet.topLevelComment.id;
        let allReplies = [];
        let nextPageToken = null;

        do {
          const repliesResponse = await youtube.comments.list({
            part: "snippet",
            parentId: topCommentId,
            maxResults: 100,
            pageToken: nextPageToken || "",
          });

          allReplies = allReplies.concat(repliesResponse.data.items);
          nextPageToken = repliesResponse.data.nextPageToken;
        } while (nextPageToken);

        thread.replies = { comments: allReplies };
      }
    }

    res.json({ success: true, comments: threads });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post("/reply-comment", async (req, res) => {
  const { commentId, replyText } = req.body;
  const youtube = google.youtube({ version: "v3", auth: oauth2Client });

  if (!commentId || !replyText)
    return res.status(400).json({ success: false, error: "commentId and replyText required" });

  try {
    const response = await youtube.comments.insert({
      part: "snippet",
      requestBody: { snippet: { parentId: commentId, textOriginal: replyText } },
    });
    res.json({ success: true, data: response.data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post("/delete-comment", async (req, res) => {
  const { commentId } = req.body;
  const youtube = google.youtube({ version: "v3", auth: oauth2Client });

  if (!commentId) return res.status(400).json({ success: false, error: "commentId required" });

  try {
    await youtube.comments.delete({ id: commentId });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ------------------ Logout ------------------
app.get("/logout", (req, res) => {
  try {
    if (fs.existsSync("tokens.json")) fs.unlinkSync("tokens.json");
    oauth2Client.setCredentials(null);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ------------------ Notes ------------------
const readNotes = () => (fs.existsSync(NOTES_FILE) ? JSON.parse(fs.readFileSync(NOTES_FILE)) : {});
const writeNotes = (notes) => fs.writeFileSync(NOTES_FILE, JSON.stringify(notes, null, 2));

app.get("/notes/:videoId", async (req, res) => {
  const { videoId } = req.params;
  if (isDBConnected()) {
    const notes = await Note.find({ videoId });
    return res.json({ success: true, notes });
  } else {
    const notes = readNotes();
    return res.json({ success: true, notes: notes[videoId] || [] });
  }
});

app.post("/notes", async (req, res) => {
  const { videoId, text } = req.body;
  if (!videoId || !text) return res.status(400).json({ success: false, error: "videoId and text required" });

  if (isDBConnected()) {
    const newNote = new Note({ videoId, text });
    await newNote.save();
    return res.json({ success: true, note: newNote });
  } else {
    const notes = readNotes();
    if (!notes[videoId]) notes[videoId] = [];
    const newNote = { id: Date.now().toString(), text };
    notes[videoId].push(newNote);
    writeNotes(notes);
    return res.json({ success: true, note: newNote });
  }
});

app.post("/notes/delete", async (req, res) => {
  const { videoId, noteId } = req.body;
  if (!videoId || !noteId) return res.status(400).json({ success: false, error: "videoId and noteId required" });

  if (isDBConnected()) {
    await Note.deleteOne({ _id: noteId });
    return res.json({ success: true });
  } else {
    const notes = readNotes();
    if (!notes[videoId]) return res.json({ success: true });
    notes[videoId] = notes[videoId].filter((n) => n.id !== noteId);
    writeNotes(notes);
    return res.json({ success: true });
  }
});

// ------------------ Event Logs ------------------
const readEvents = () => (fs.existsSync(EVENTS_FILE) ? JSON.parse(fs.readFileSync(EVENTS_FILE)) : []);
const writeEvents = (events) => fs.writeFileSync(EVENTS_FILE, JSON.stringify(events, null, 2));

app.post("/log-event", async (req, res) => {
  const { eventType, details } = req.body;
  if (!eventType || !details) return res.status(400).json({ success: false, error: "eventType and details required" });

  if (isDBConnected()) {
    const newEvent = new EventLog({ eventType, details });
    await newEvent.save();
    return res.json({ success: true });
  } else {
    const events = readEvents();
    events.push({ id: Date.now().toString(), eventType, details, timestamp: new Date().toISOString() });
    writeEvents(events);
    return res.json({ success: true });
  }
});

// ------------------ Start Server ------------------
app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));

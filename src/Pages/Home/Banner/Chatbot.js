import React, { useState } from 'react';
import {
  Fab,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Button,
  List,
  ListItem,
  ListItemText,
  Box,
  Slide,
  CircularProgress,
  Alert,
} from '@mui/material';
import ChatIcon from '@mui/icons-material/Chat';
import SendIcon from '@mui/icons-material/Send';
import api from '../../../services/api';
import endpoints from '../../../services/endpoints';

const Transition = React.forwardRef(function Transition(props, ref) {
  return <Slide direction="up" ref={ref} {...props} />;
});

const Chatbot = () => {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleClickOpen = () => {
    setOpen(true);
    if (messages.length === 0) {
      setMessages([{ text: 'Hello! I am MediBot, your healthcare assistant. How can I help with medicine or health queries today?', sender: 'bot' }]);
    }
  };

  const handleClose = () => {
    setOpen(false);
  };

  const handleSend = async () => {
    if (!input.trim()) return;

    const userMessage = { text: input, sender: 'user' };
    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setLoading(true);
    setError(null);

    try {
      const response = await api.post(endpoints.chat, { message: input });
      const botMessage = { text: response.data.reply, sender: 'bot' };
      setMessages((prev) => [...prev, botMessage]);
      console.log('Bot response:', response.data.reply);
    } catch (err) {
      setError(err.response?.data?.error || 'Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Fab
        color="primary"
        aria-label="chat"
        sx={{
          position: 'fixed',
          bottom: { xs: 'calc(76px + env(safe-area-inset-bottom))', md: 24 },
          right: { xs: 16, md: 24 },
          zIndex: (theme) => theme.zIndex.appBar + 1,
          bgcolor: 'primary.main',
          '&:hover': { bgcolor: 'primary.dark' },
        }}
        onClick={handleClickOpen}
      >
        <ChatIcon />
      </Fab>
      <Dialog
        open={open}
        slots={{ transition: Transition }}
        keepMounted
        onClose={handleClose}
        aria-describedby="chatbot-dialog"
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: 2,
            boxShadow: '0 4px 20px rgba(0,0,0,0.2)',
          },
        }}
      >
        <DialogTitle sx={{ bgcolor: 'primary.dark', color: 'common.white', textAlign: 'center' }}>
          MediBot - Healthcare Assistant
        </DialogTitle>
        <DialogContent dividers sx={{ height: { xs: 360, sm: 400 }, maxHeight: '60vh', overflowY: 'auto', bgcolor: 'background.default' }}>
          <List>
            {messages.map((msg, index) => (
              <ListItem
                key={index}
                sx={{
                  justifyContent: msg.sender === 'user' ? 'flex-end' : 'flex-start',
                  px: 0,
                }}
              >
                <Box
                  sx={{
                    maxWidth: '70%',
                    p: 1.5,
                    borderRadius: 2,
                    bgcolor: msg.sender === 'user' ? 'primary.main' : 'background.paper',
                    color: msg.sender === 'user' ? 'common.white' : 'text.primary',
                    border: '1px solid',
                    borderColor: msg.sender === 'user' ? 'primary.main' : 'divider',
                  }}
                >
                  <ListItemText primary={msg.text} />
                </Box>
              </ListItem>
            ))}
            {loading && (
              <ListItem sx={{ justifyContent: 'flex-start' }}>
                <CircularProgress size={24} />
              </ListItem>
            )}
          </List>
          {error && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {error}
            </Alert>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 2, bgcolor: 'background.default' }}>
          <TextField
            autoFocus
            margin="dense"
            id="input"
            label="Type your message"
            type="text"
            fullWidth
            variant="outlined"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleSend()}
            disabled={loading}
          />
          <Button onClick={handleSend} color="primary" disabled={loading} endIcon={<SendIcon />}>
            Send
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default Chatbot;
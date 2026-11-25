import React, { useState } from 'react';
import { styled } from '@mui/material/styles';
import {
    Card,
    CardHeader,
    CardContent,
    CardActions,
    Avatar,
    IconButton,
    Typography,
    Rating,
    Collapse,
    Box,
} from '@mui/material';
import { red } from '@mui/material/colors';
import FavoriteIcon from '@mui/icons-material/Favorite';
import ShareIcon from '@mui/icons-material/Share';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import swal from '../../../services/notification';

const labels = {
    0.5: 'Useless',
    1: 'Useless+',
    1.5: 'Poor',
    2: 'Poor+',
    2.5: 'Ok',
    3: 'Ok+',
    3.5: 'Good',
    4: 'Good+',
    4.5: 'Excellent',
    5: 'Excellent+',
};

const ExpandMore = styled((props) => {
    const { expand, ...other } = props;
    return <IconButton {...other} />;
})(({ theme }) => ({
    marginLeft: 'auto',
    transition: theme.transitions.create('transform', {
        duration: theme.transitions.duration.shortest,
    }),
    variants: [
        {
            props: ({ expand }) => !expand,
            style: { transform: 'rotate(0deg)' },
        },
        {
            props: ({ expand }) => !!expand,
            style: { transform: 'rotate(180deg)' },
        },
    ],
}));

const ReviewInfo = ({ reviewInfo, index }) => {
    const [expanded, setExpanded] = useState(false);
    const [liked, setLiked] = useState(false);

    const handleExpandClick = () => {
        setExpanded(!expanded);
    };

    const handleLikeClick = () => {
        setLiked(!liked);
    };

    const handleShareClick = async () => {
        const reviewUrl = `${window.location.origin}${window.location.pathname}#${reviewInfo._id || ''}`;

        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(reviewUrl);
            } else {
                const textArea = document.createElement('textarea');
                textArea.value = reviewUrl;
                document.body.appendChild(textArea);
                textArea.select();
                document.execCommand('copy');
                document.body.removeChild(textArea);
            }

            await swal.fire({
                title: 'Link Copied!',
                text: 'Review link copied to clipboard.',
                icon: 'success',
                confirmButtonColor: '#3085d6',
                customClass: { popup: 'swal-wide' },
            });
        } catch (error) {
            console.error('Unable to copy review link:', error);
            await swal.fire({
                title: 'Unable to Copy Link',
                text: 'Please copy the link from your browser address bar.',
                icon: 'error',
                confirmButtonColor: '#d33',
            });
        }
    };

    const getInitials = (name) => {
        return name
            ? name
                  .split(' ')
                  .map((n) => n[0])
                  .join('')
                  .toUpperCase()
                  .slice(0, 2)
            : 'NA';
    };

    return (
        <Card
            id={reviewInfo._id}
            sx={{
                maxWidth: 345,
                borderRadius: 3,
                boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                background: 'linear-gradient(135deg, #ffffff, #f9fbfc)',
                position: 'relative',
                overflow: 'visible',
                '&:hover': {
                    boxShadow: '0 6px 16px rgba(0,0,0,0.2)',
                },
            }}
        >
            <CardHeader
                avatar={
                    <Avatar sx={{ bgcolor: red[500] }} aria-label="reviewer">
                        {getInitials(reviewInfo.name)}
                    </Avatar>
                }
                title={reviewInfo.name}
                subheader={new Date(reviewInfo.date).toLocaleDateString()}
                sx={{ bgcolor: '#e3f2fd', color: '#1976d2' }}
            />
            <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                    <Rating
                        value={reviewInfo.rating}
                        precision={0.5}
                        readOnly
                        sx={{ '& .MuiRating-iconFilled': { color: '#1976d2' } }}
                    />
                    <Typography variant="body2" sx={{ ml: 1, color: '#1976d2' }}>
                        {labels[reviewInfo.rating]}
                    </Typography>
                </Box>
                <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{
                        maxHeight: expanded ? 'none' : '3em',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        display: '-webkit-box',
                        WebkitLineClamp: expanded ? 'none' : 2,
                        WebkitBoxOrient: 'vertical',
                    }}
                >
                    {reviewInfo.feedback}
                </Typography>
            </CardContent>
            <CardActions disableSpacing>
                <IconButton
                    aria-label="add to favorites"
                    onClick={handleLikeClick}
                    sx={{ color: liked ? red[500] : 'inherit' }}
                >
                    <FavoriteIcon />
                </IconButton>
                <IconButton aria-label="share" onClick={handleShareClick}>
                    <ShareIcon />
                </IconButton>
                {(reviewInfo.feedback || '').length > 100 && (
                    <ExpandMore
                        expand={expanded}
                        onClick={handleExpandClick}
                        aria-expanded={expanded}
                        aria-label="show more"
                    >
                        <ExpandMoreIcon />
                    </ExpandMore>
                )}
            </CardActions>
            <Collapse in={expanded} timeout="auto" unmountOnExit>
                <CardContent>
                    <Typography variant="body2" color="text.secondary">
                        {reviewInfo.feedback}
                    </Typography>
                </CardContent>
            </Collapse>
        </Card>
    );
};

export default ReviewInfo;
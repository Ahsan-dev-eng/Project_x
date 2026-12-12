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
import useReducedMotion from '../../../Hooks/useReducedMotion';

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
    '@media (prefers-reduced-motion: reduce)': {
        transition: 'none',
    },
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

const ReviewInfo = ({ reviewInfo }) => {
    const [expanded, setExpanded] = useState(false);
    const [liked, setLiked] = useState(false);
    const prefersReducedMotion = useReducedMotion();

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
                width: '100%',
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                borderRadius: 3,
                bgcolor: 'background.paper',
                position: 'relative',
                overflow: 'hidden',
                '&:hover': {
                    borderColor: 'primary.light',
                },
            }}
        >
            <CardHeader
                avatar={
                    <Avatar sx={{ bgcolor: 'primary.main' }} aria-label="reviewer">
                        {getInitials(reviewInfo.name)}
                    </Avatar>
                }
                title={reviewInfo.name}
                subheader={new Date(reviewInfo.date).toLocaleDateString()}
                sx={{
                    bgcolor: 'rgba(20, 184, 166, 0.09)',
                    color: 'primary.dark',
                    '& .MuiCardHeader-subheader': { color: 'text.secondary' },
                }}
            />
            <CardContent sx={{ flexGrow: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', mb: 2 }}>
                    <Rating
                        value={reviewInfo.rating}
                        precision={0.5}
                        readOnly
                        sx={{ '& .MuiRating-iconFilled': { color: 'warning.main' } }}
                    />
                    <Typography variant="body2" sx={{ ml: 1, color: 'primary.dark' }}>
                        {labels[reviewInfo.rating]}
                    </Typography>
                </Box>
                <Collapse
                    in={expanded}
                    timeout={prefersReducedMotion ? 0 : 'auto'}
                    collapsedSize="3.2em"
                >
                    <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
                        {reviewInfo.feedback}
                    </Typography>
                </Collapse>
            </CardContent>
            <CardActions disableSpacing sx={{ mt: 'auto', borderTop: '1px solid', borderColor: 'divider', px: 1 }}>
                <IconButton
                    aria-label="add to favorites"
                    aria-pressed={liked}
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
                        aria-label={expanded ? 'show less' : 'show more'}
                    >
                        <ExpandMoreIcon />
                    </ExpandMore>
                )}
            </CardActions>
        </Card>
    );
};

export default ReviewInfo;
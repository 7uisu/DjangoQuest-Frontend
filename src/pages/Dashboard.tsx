import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Paper,
  Card,
  CardContent,
  Avatar,
  Divider,
  CircularProgress,
  Grid,
  Grid2,
  Button,
  useTheme,
  alpha,
  styled,
  Chip,
  LinearProgress,
  Container,
  Fade,
  Grow,
  TextField,
  IconButton,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  Tabs,
  Tab,
  Badge,
} from '@mui/material';
import {
  Person as PersonIcon,
  EmojiEvents as AchievementIcon,
  Timeline as TimelineIcon,
  VerifiedUser as VerifiedIcon,
  GppBad as UnverifiedIcon,
  Edit as EditIcon,
  ArrowUpward as LevelUpIcon, // Simplified to one ArrowUpward import
  PhotoCamera as PhotoCameraIcon,
  Save as SaveIcon,
  Cancel as CancelIcon,
  WorkspacePremium as CertIcon,
  EmojiEvents as TrophyIcon,
  Lock as LockIcon,
  Download as DownloadIcon,
  Campaign as CampaignIcon,
  ExpandMore as ExpandMoreIcon,
  Leaderboard as LeaderboardIcon,
  AutoAwesome as JourneyIcon,
  Close as CloseIcon,
} from '@mui/icons-material';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { updateUserProfile, downloadCertificate, CertificateData, getUserAchievements, getAchievements } from '../api/user';
import { resolveBaseUrl } from '../api/axios';
import LoadingSpinner from '../components/LoadingSpinner';
import { unenrollClassroom, enrollClassroom } from '../api/game';
import { getLeaderboard, LeaderboardEntry } from '../api/leaderboard';
import { LANDING_COMPLETE_KEY } from './MarketingLanding';
import axios from 'axios';

// Announcements API
const announcementsApi = axios.create({ baseURL: resolveBaseUrl('/api/announcements'), headers: { 'Content-Type': 'application/json' } });
announcementsApi.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token');
  if (token) config.headers['Authorization'] = `Bearer ${token}`;
  return config;
});

interface AnnouncementItem {
  id: number;
  author_name: string;
  announcement_type: string;
  title: string;
  body: string;
  target_classrooms: { id: number; name: string }[];
  created_at: string;
}

// Styled components (unchanged)
const GradientPaper = styled(Paper)(({ theme }) => ({
  background: `linear-gradient(135deg, ${alpha(theme.palette.primary.main, 0.1)} 0%, ${alpha(theme.palette.primary.dark, 0.2)} 100%)`,
  borderRadius: theme.shape.borderRadius * 2,
  boxShadow: '0 8px 16px rgba(0,0,0,0.1)',
  transition: 'transform 0.3s ease-in-out, box-shadow 0.3s ease-in-out',
  '&:hover': {
    transform: 'translateY(-4px)',
    boxShadow: '0 12px 20px rgba(0,0,0,0.15)',
  },
}));

const StatsCard = styled(Card)(({ theme }) => ({
  height: '100%',
  borderRadius: theme.shape.borderRadius * 1.5,
  overflow: 'hidden',
  position: 'relative',
  '&::before': {
    content: '""',
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '4px',
    background: `linear-gradient(90deg, ${theme.palette.primary.main}, ${theme.palette.secondary.main})`,
  },
}));

const ProfileAvatar = styled(Avatar)(({ theme }) => ({
  width: 120,
  height: 120,
  boxShadow: `0 4px 20px ${alpha(theme.palette.primary.main, 0.4)}`,
  border: `4px solid ${theme.palette.background.paper}`,
  margin: theme.spacing(2),
}));

const Dashboard: React.FC = () => {
  const { user, isLoading, setUser } = useAuth();
  const [achievements, setAchievements] = useState<any[]>([]);
  const [isAchievementsLoading, setIsAchievementsLoading] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    first_name: user?.first_name || '',
    last_name: user?.last_name || '',
    bio: user?.profile?.bio || '',
  });
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const [unenrollDialogOpen, setUnenrollDialogOpen] = useState(false);
  const [unenrolling, setUnenrolling] = useState(false);

  const [enrollCode, setEnrollCode] = useState('');
  const [enrolling, setEnrolling] = useState(false);
  const [enrollError, setEnrollError] = useState('');
  const [downloading, setDownloading] = useState<string | null>(null);

  // Announcements
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [readIds, setReadIds] = useState<number[]>(() => {
    try { return JSON.parse(localStorage.getItem('dq_read_announcements') || '[]'); } catch { return []; }
  });
  const [expandedAnnId, setExpandedAnnId] = useState<number | null>(null);

  const [annDialog, setAnnDialog] = useState(false);
  const [annTab, setAnnTab] = useState(0);

  // Leaderboard
  const [leaderboardEntries, setLeaderboardEntries] = useState<LeaderboardEntry[]>([]);
  const [leaderboardScope, setLeaderboardScope] = useState<'classroom' | 'global'>('classroom');
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [showJourneyBanner, setShowJourneyBanner] = useState(() => (
    localStorage.getItem(LANDING_COMPLETE_KEY) === 'true' &&
    localStorage.getItem('djangoquest-dashboard-banner-dismissed') !== 'true'
  ));

  // Onboarding Popup Logic
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  useEffect(() => {
    if (user) {
      const key = `dq_onboarding_${user.username}`;
      if (!localStorage.getItem(key)) {
        setTimeout(() => setOnboardingOpen(true), 800);
        localStorage.setItem(key, 'true');
      }
    }
  }, [user]);

  const theme = useTheme();

  const BASE_URL = resolveBaseUrl('');

  const dismissJourneyBanner = () => {
    localStorage.setItem('djangoquest-dashboard-banner-dismissed', 'true');
    setShowJourneyBanner(false);
  };

  const resolveAvatarUrl = (avatar?: string | null): string | null => {
    if (!avatar) return null;
    if (avatar.startsWith('data:') || avatar.startsWith('blob:')) return avatar;
    if (avatar.startsWith('http://') || avatar.startsWith('https://')) return avatar;
    const normalizedPath = avatar.startsWith('/') ? avatar : `/${avatar}`;
    return `${BASE_URL}${normalizedPath}`;
  };

  useEffect(() => {
    if (user) {
      setFormData({
        first_name: user.first_name || '',
        last_name: user.last_name || '',
        bio: user.profile?.bio || '',
      });
      // Fetch announcements
      announcementsApi.get('/').then(res => setAnnouncements(res.data.results ?? res.data)).catch(() => {});
      // Fetch leaderboard
      setLeaderboardLoading(true);
      getLeaderboard('classroom').then(r => setLeaderboardEntries(r.entries)).catch(() => {}).finally(() => setLeaderboardLoading(false));

      setAvatarPreview(resolveAvatarUrl(user.profile?.avatar));

      setIsAchievementsLoading(true);
      const fetchAchievements = async () => {
        try {
          const [allAchvs, userAchvs] = await Promise.all([
            getAchievements(),
            getUserAchievements()
          ]);
          
          // Map unlocked logic
          const merged = allAchvs.map((ach) => {
            const unlockedData = userAchvs.find((ua) => ua.achievement.id === ach.id);
            return {
              ...ach,
              unlocked: !!unlockedData,
              date_unlocked: unlockedData ? unlockedData.date_unlocked : null,
            };
          });
          
          setAchievements(merged);
        } catch (error) {
          console.error("Failed to fetch achievements:", error);
        } finally {
          setIsAchievementsLoading(false);
        }
      };
      fetchAchievements();
    }
  }, [user, BASE_URL]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      setAvatarFile(file);
      const reader = new FileReader();
      reader.onload = () => setAvatarPreview(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setError('');
    try {
      const updateData = {
        first_name: formData.first_name,
        last_name: formData.last_name,
        profile: { bio: formData.bio, avatar: avatarFile },
      };
      const updatedUser = await updateUserProfile(updateData);
      setUser(updatedUser);
      setAvatarPreview(resolveAvatarUrl(updatedUser.profile.avatar));
      setEditMode(false);
      setAvatarFile(null);
    } catch (err: any) {
      console.error('Failed to update profile:', err);
      setError(err.response?.data?.detail || 'Failed to update profile. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    if (user) {
      setFormData({
        first_name: user.first_name,
        last_name: user.last_name,
        bio: user.profile?.bio,
      });
      setAvatarPreview(resolveAvatarUrl(user.profile?.avatar));
    }
    setAvatarFile(null);
    setEditMode(false);
  };

  const handleUnenroll = async () => {
    if (!user) return;
    setUnenrolling(true);
    try {
      await unenrollClassroom();
      const updatedUser = {
        ...user,
        profile: {
          ...user.profile,
          classroom_name: null,
          teacher_name: null,
        },
      } as const;
      setUser(updatedUser);
      setUnenrollDialogOpen(false);
    } catch (err: any) {
      console.error('Failed to unenroll:', err);
    } finally {
      setUnenrolling(false);
    }
  };

  const handleEnroll = async () => {
    if (!user || !enrollCode.trim()) return;
    setEnrolling(true);
    setEnrollError('');
    try {
      const result = await enrollClassroom(enrollCode.trim());
      const updatedUser = {
        ...user,
        profile: {
          ...user.profile,
          classroom_name: result.classroom_name,
          teacher_name: result.teacher,
        },
      } as const;
      setUser(updatedUser);
      setEnrollCode('');
    } catch (err: any) {
      console.error('Failed to enroll:', err);
      setEnrollError(err.response?.data?.detail || 'Failed to enroll in classroom. Please check your code.');
    } finally {
      setEnrolling(false);
    }
  };

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', backgroundColor: "background.default" }}>
        <LoadingSpinner size={90} message="Syncing Character Data..." />
      </Box>
    );
  }

  if (!user) {
    return (
      <Box sx={{ minHeight: '100vh', width: '100%', backgroundColor: "background.default", display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: 2 }}>
        <Typography variant="h3" sx={{ color: 'var(--mui-palette-text-primary)',  }}>Not Authenticated</Typography>
        <Button variant="contained" size="large" sx={{ borderRadius: 8, padding: '12px 32px', background: `linear-gradient(90deg, ${theme.palette.primary.main}, ${theme.palette.secondary.main})`, boxShadow: '0 4px 20px rgba(0,0,0,0.25)', '&:hover': { background: `linear-gradient(90deg, ${theme.palette.primary.dark}, ${theme.palette.secondary.dark})`, transform: 'translateY(-2px)' } }}>Log In</Button>
      </Box>
    );
  }

  const currentXP = user.profile?.total_xp ?? 0;
  const xpPerLevel = 100;
  const currentLevel = Math.floor(currentXP / xpPerLevel);
  const nextLevelXP = (currentLevel + 1) * xpPerLevel;
  const xpProgress = ((currentXP % xpPerLevel) / xpPerLevel) * 100;
  const gameSyncDate = user.game_last_synced_at ? new Date(user.game_last_synced_at) : null;
  const gameSyncIsStale = !gameSyncDate || Date.now() - gameSyncDate.getTime() > 7 * 24 * 60 * 60 * 1000;

  return (
    <Box sx={{ minHeight: '100vh', width: '100%', minWidth: 0, overflowX: 'hidden', backgroundColor: "background.default", backgroundAttachment: 'fixed', backgroundSize: 'cover', display: 'flex', justifyContent: 'center', pt: { xs: 9, sm: 10 }, pb: 6 }}>
      <Container maxWidth="lg">
        <Fade in={true} timeout={800}>
          <Box sx={{ mb: 5 }}>
            <Typography variant="h3" sx={{ color: 'var(--mui-palette-text-primary)', fontWeight: 'bold',  }}>Welcome back, {user.username}!</Typography>
            <Typography variant="h6" sx={{ color: alpha(theme.palette.text.primary, 0.8),  }}>Check out your latest achievements and track your progress.</Typography>
          </Box>
        </Fade>

        <Alert severity={gameSyncIsStale ? 'warning' : 'info'} sx={{ mb: 3, alignItems: 'center' }}>
          <Typography variant="body2">
            {gameSyncDate
              ? `Game progress last synced ${gameSyncDate.toLocaleString()}. This website shows the latest save received by the server; newer offline progress may not appear here yet.`
              : 'No game save has synced to this account yet. Progress played offline may not appear on this website until the game connects and uploads a save.'}
            {user.game_last_opened_at && ` Last game session reported: ${new Date(user.game_last_opened_at).toLocaleString()}.`}
          </Typography>
        </Alert>

        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, mb: 3, borderColor: 'divider' }}>
          <Typography variant="subtitle1" fontWeight={700} gutterBottom>How to read your progress</Typography>
          <Typography variant="body2" color="text.secondary">
            Story progress tracks required story milestones. Grades show academic results. Learning Mode is optional practice, and Junior Web Developer is bonus DLC; neither changes your Story progress.
          </Typography>
        </Paper>

        {showJourneyBanner && (
          <Paper
            elevation={0}
            sx={{
              p: { xs: 2.5, md: 3 },
              mb: 4,
              border: '1px solid',
              borderColor: 'divider',
              borderRadius: 2,
              bgcolor: 'background.paper',
              display: 'flex',
              gap: 2,
              alignItems: { xs: 'flex-start', md: 'center' },
              flexDirection: { xs: 'column', md: 'row' },
            }}
          >
            <Avatar sx={{ bgcolor: 'primary.main' }}>
              <JourneyIcon />
            </Avatar>
            <Box sx={{ flex: 1 }}>
              <Typography variant="h6" sx={{ fontWeight: 700 }}>
                Your DjangoQuest journey is ready.
              </Typography>
              <Typography color="text.secondary">
                Continue from the landing page into tutorials, classroom progress, achievements, and your game-linked profile.
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
              <Button variant="contained" component="a" href="/tutorials">
                Browse Tutorials
              </Button>
              <IconButton onClick={dismissJourneyBanner} aria-label="dismiss onboarding banner">
                <CloseIcon />
              </IconButton>
            </Box>
          </Paper>
        )}

        <Dialog open={onboardingOpen} onClose={() => setOnboardingOpen(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3, bgcolor: 'background.paper', backgroundImage: 'none' } }}>
          <DialogTitle sx={{ fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: 1.5, pb: 1, color: 'text.primary' }}>
            <Avatar sx={{ bgcolor: alpha(theme.palette.primary.main, 0.1), color: 'primary.main', width: 40, height: 40 }}>
              <JourneyIcon />
            </Avatar>
            Welcome to DjangoQuest!
          </DialogTitle>
          <DialogContent>
            <DialogContentText paragraph sx={{ color: 'text.secondary', mb: 3 }}>
              We're excited to have you on board! If this is your first time here, here's a quick guide to start your journey:
            </DialogContentText>
            
            <Box sx={{ display: 'flex', gap: 2, mb: 3 }}>
              <Avatar sx={{ bgcolor: theme.palette.primary.main, width: 32, height: 32, fontSize: '1rem', fontWeight: 'bold' }}>1</Avatar>
              <Box>
                <Typography variant="subtitle1" fontWeight="bold" color="text.primary">Download the Game Client</Typography>
                <Typography variant="body2" color="text.secondary">
                  DjangoQuest is an interactive game. Head to the Downloads page to grab the latest release for your computer.
                </Typography>
              </Box>
            </Box>
            
            <Box sx={{ display: 'flex', gap: 2, mb: 3 }}>
              <Avatar sx={{ bgcolor: theme.palette.secondary.main, width: 32, height: 32, fontSize: '1rem', fontWeight: 'bold' }}>2</Avatar>
              <Box>
                <Typography variant="subtitle1" fontWeight="bold" color="text.primary">Enroll in a Classroom</Typography>
                <Typography variant="body2" color="text.secondary">
                  Using the "User Info" panel right here on your dashboard, enter your teacher's code so your progress is tracked for your subject.
                </Typography>
              </Box>
            </Box>

            <Box sx={{ display: 'flex', gap: 2, mb: 1 }}>
              <Avatar sx={{ bgcolor: theme.palette.success.main, width: 32, height: 32, fontSize: '1rem', fontWeight: 'bold' }}>3</Avatar>
              <Box>
                <Typography variant="subtitle1" fontWeight="bold" color="text.primary">Play and Learn!</Typography>
                <Typography variant="body2" color="text.secondary">
                  Log into the game client using this exact account. Complete quests and answer questions to see your XP and badges appear here!
                </Typography>
              </Box>
            </Box>
          </DialogContent>
          <DialogActions sx={{ p: 3, pt: 1 }}>
            <Button onClick={() => setOnboardingOpen(false)} sx={{ color: 'text.secondary', textTransform: 'none' }}>
              I'll do it later
            </Button>
            <Button component={Link} to="/download" variant="contained" onClick={() => setOnboardingOpen(false)} sx={{ borderRadius: 2, px: 3, textTransform: 'none' }}>
              Go to Downloads
            </Button>
          </DialogActions>
        </Dialog>

        {/* ── Announcements Button ── */}
        {announcements.length > 0 && (
          <Box sx={{ mb: 4 }}>
            <Badge badgeContent={announcements.filter(a => !readIds.includes(a.id)).length} color="error" overlap="circular">
              <Button
                variant="outlined"
                onClick={() => setAnnDialog(true)}
                startIcon={<CampaignIcon />}
                sx={{
                  color: "text.primary", borderColor: alpha(theme.palette.text.primary, 0.3), textTransform: 'none', borderRadius: 8, px: 3,
                  '&:hover': { borderColor: "text.primary", bgcolor: alpha(theme.palette.text.primary, 0.1) }
                }}
              >
                View Announcements
              </Button>
            </Badge>
          </Box>
        )}

        <Grid container spacing={4}>
          <Grid item xs={12} md={4}>
            <Grow in={true} timeout={800}>
              <GradientPaper sx={{ p: 3, height: '100%' }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', position: 'relative' }}>
                  <ProfileAvatar src={avatarPreview || undefined}>
                    <PersonIcon sx={{ fontSize: 60 }} />
                  </ProfileAvatar>
                  {!editMode && (
                    <Box sx={{ position: 'absolute', top: 0, right: 0 }}>
                      <Button startIcon={<EditIcon />} variant="outlined" size="small" onClick={() => setEditMode(true)} sx={{ borderRadius: 8, color: 'var(--mui-palette-text-primary)', borderColor: alpha(theme.palette.text.primary, 0.5), '&:hover': { borderColor: 'var(--mui-palette-text-primary)' } }}>Edit Profile</Button>
                    </Box>
                  )}
                  {editMode && (
                    <Box sx={{ position: 'absolute', top: theme.spacing(2), right: theme.spacing(2) }}>
                      <input accept="image/*" style={{ display: 'none' }} id="avatar-upload" type="file" onChange={handleAvatarChange} />
                      <label htmlFor="avatar-upload">
                        <IconButton color="primary" component="span" sx={{ bgcolor: alpha(theme.palette.primary.main, 0.8), '&:hover': { bgcolor: theme.palette.primary.main } }}>
                          <PhotoCameraIcon sx={{ color: "text.primary" }} />
                        </IconButton>
                      </label>
                    </Box>
                  )}
                  <Typography variant="h4" sx={{ fontWeight: 'bold', mb: 0.5, color: 'var(--mui-palette-text-primary)' }}>{formData.first_name} {formData.last_name}</Typography>
                  <Typography variant="subtitle1" sx={{ color: alpha(theme.palette.text.primary, 0.8), mb: 1 }}>@{user.username}</Typography>
                  <Chip icon={user.is_verified ? <VerifiedIcon /> : <UnverifiedIcon />} label={user.is_verified ? "Verified" : "Unverified"} color={user.is_verified ? "success" : "warning"} sx={{ mb: 3 }} />
                </Box>
                <Divider sx={{ my: 3 }}><Chip label="User Info" sx={{ color: 'var(--mui-palette-text-primary)' }} /></Divider>
                <Box sx={{ mt: 2 }}>
                  {!editMode ? (
                    <>
                      <Typography variant="body1" gutterBottom sx={{ display: 'flex', justifyContent: 'space-between', color: 'var(--mui-palette-text-primary)' }}><span style={{ fontWeight: 'bold' }}>Email:</span><span>{user.email}</span></Typography>
                      <Typography variant="body1" gutterBottom sx={{ display: 'flex', justifyContent: 'space-between', color: 'var(--mui-palette-text-primary)' }}><span style={{ fontWeight: 'bold' }}>Member since:</span><span>{new Date(user.date_joined).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}</span></Typography>
                      <Typography variant="body1" gutterBottom sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', color: 'var(--mui-palette-text-primary)' }}><span style={{ fontWeight: 'bold' }}>Level:</span><span>Level {currentLevel}</span></Typography>

                      {user.profile?.classroom_name ? (
                        <Box sx={{ mt: 2, mb: 3, p: 2, bgcolor: alpha(theme.palette.primary.main, 0.1), borderRadius: 2, border: `1px solid ${alpha(theme.palette.primary.main, 0.3)}` }}>
                          <Typography variant="body2" sx={{ fontWeight: 'bold', color: theme.palette.primary.light }}>Enrolled Classroom</Typography>
                          <Typography variant="h6" sx={{ color: 'var(--mui-palette-text-primary)', mt: 0.5 }}>{user.profile?.classroom_name}</Typography>
                          <Typography variant="body2" sx={{ color: alpha(theme.palette.text.primary, 0.7), mb: 1.5 }}>Teacher: {user.profile?.teacher_name}</Typography>
                          <Button size="small" variant="outlined" color="error" onClick={() => setUnenrollDialogOpen(true)} sx={{ borderRadius: 4, textTransform: 'none' }}>Unenroll</Button>
                        </Box>
                      ) : (
                        <Box sx={{ mt: 2, mb: 3, p: 2, bgcolor: alpha(theme.palette.secondary.main, 0.1), borderRadius: 2, border: `1px solid ${alpha(theme.palette.secondary.main, 0.3)}` }}>
                          <Typography variant="body2" sx={{ fontWeight: 'bold', color: theme.palette.secondary.light }}>Join a Classroom</Typography>
                          <Typography variant="body2" sx={{ color: alpha(theme.palette.text.primary, 0.7), mb: 1.5, mt: 0.5 }}>Enter your teacher's code to enroll.</Typography>
                          <Box sx={{ display: 'flex', gap: 1 }}>
                            <TextField
                              size="small"
                              placeholder="Enrollment Code"
                              value={enrollCode}
                              onChange={(e) => setEnrollCode(e.target.value)}
                              sx={{ '& .MuiInputBase-root': { bgcolor: "background.paper", color: "text.primary" } }}
                            />
                            <Button
                              variant="contained"
                              color="secondary"
                              onClick={handleEnroll}
                              disabled={enrolling || !enrollCode.trim()}
                              sx={{ textTransform: 'none', px: 3, borderRadius: 2 }}
                            >
                              {enrolling ? <CircularProgress size={20} /> : 'Enroll'}
                            </Button>
                          </Box>
                          {enrollError && <Typography variant="caption" color="error" sx={{ mt: 1, display: 'block' }}>{enrollError}</Typography>}
                        </Box>
                      )}

                      <Box sx={{ mt: 2, mb: 4 }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                          <Typography variant="body2" sx={{ fontWeight: 'bold', color: 'var(--mui-palette-text-primary)' }}>XP Progress</Typography>
                          <Typography variant="body2" sx={{ color: alpha(theme.palette.text.primary, 0.8) }}>{currentXP % xpPerLevel}/{xpPerLevel} XP</Typography>
                        </Box>
                        <LinearProgress variant="determinate" value={xpProgress} sx={{ height: 10, borderRadius: 5, backgroundColor: alpha(theme.palette.primary.main, 0.2), '& .MuiLinearProgress-bar': { backgroundImage: `linear-gradient(90deg, ${theme.palette.primary.main}, ${theme.palette.secondary.main})`, borderRadius: 5 } }} />
                        <Typography variant="caption" sx={{ mt: 1, color: alpha(theme.palette.text.primary, 0.7), textAlign: 'right' }}>{nextLevelXP - currentXP} XP until Level {currentLevel + 1}</Typography>
                      </Box>
                      <Typography variant="body1" sx={{ fontWeight: 'bold', mb: 1, color: 'var(--mui-palette-text-primary)' }}>Bio:</Typography>
                      <Paper elevation={0} sx={{ p: 2, bgcolor: alpha(theme.palette.background.paper, 0.6), borderRadius: 2 }}><Typography variant="body2">{formData.bio || 'No bio provided.'}</Typography></Paper>
                    </>
                  ) : (
                    <Box sx={{ width: '100%' }}>
                      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
                      <TextField label="First Name" name="first_name" value={formData.first_name} onChange={handleInputChange} fullWidth margin="normal" size="small" sx={{ '& .MuiInputBase-root': { bgcolor: "background.paper", color: "text.primary" }, '& .MuiInputLabel-root': { color: alpha(theme.palette.text.primary, 0.7) } }} />
                      <TextField label="Last Name" name="last_name" value={formData.last_name} onChange={handleInputChange} fullWidth margin="normal" size="small" sx={{ '& .MuiInputBase-root': { bgcolor: "background.paper", color: "text.primary" }, '& .MuiInputLabel-root': { color: alpha(theme.palette.text.primary, 0.7) } }} />
                      <TextField label="Bio" name="bio" value={formData.bio} onChange={handleInputChange} fullWidth margin="normal" multiline rows={4} size="small" sx={{ '& .MuiInputBase-root': { bgcolor: "background.paper", color: "text.primary" }, '& .MuiInputLabel-root': { color: alpha(theme.palette.text.primary, 0.7) } }} />
                      <Box sx={{ display: 'flex', gap: 1, mt: 2, justifyContent: 'center' }}>
                        <Button startIcon={<SaveIcon />} variant="contained" onClick={handleSave} disabled={saving} sx={{ bgcolor: theme.palette.primary.main, '&:hover': { bgcolor: theme.palette.primary.dark } }}>{saving ? <CircularProgress size={24} /> : 'Save'}</Button>
                        <Button startIcon={<CancelIcon />} variant="outlined" onClick={handleCancel} disabled={saving} sx={{ color: 'var(--mui-palette-text-primary)', borderColor: alpha(theme.palette.text.primary, 0.5), '&:hover': { borderColor: 'var(--mui-palette-text-primary)', bgcolor: alpha(theme.palette.background.paper, 0.2) } }}>Cancel</Button>
                      </Box>
                    </Box>
                  )}
                </Box>
              </GradientPaper>
            </Grow>
          </Grid>

          <Grid item xs={12} md={8}>
            <Grow in={true} timeout={1000}>
              <GradientPaper sx={{ p: 3, mb: 4 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                  <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' }, gap: 2, mb: 2 }}>
                    <Typography variant="h5" sx={{ fontWeight: 'bold', display: 'flex', alignItems: 'center', color: 'var(--mui-palette-text-primary)' }}>
                      <LevelUpIcon sx={{ mr: 1, color: theme.palette.primary.main }} />
                      Progress Snapshot
                    </Typography>
                    <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
                      <Chip label={`Total XP: ${currentXP}`} color="primary" sx={{ borderRadius: 4, fontWeight: 'bold', background: `linear-gradient(90deg, ${theme.palette.primary.main}, ${theme.palette.secondary.main})` }} />
                    </Box>
                  </Box>
                </Box>
                <Grid container spacing={3}>
                  <Grid item xs={12} sm={6} md={4}>
                    <StatsCard>
                      <CardContent>
                        <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                          <TimelineIcon color="primary" sx={{ fontSize: 30, mr: 1 }} />
                          <Typography variant="h6" sx={{ fontWeight: 'bold' }}>Total XP</Typography>
                        </Box>
                        <Typography variant="h4">{currentXP}</Typography>
                        <Typography variant="body2" color="textSecondary">Earned through activities and achievements.</Typography>
                      </CardContent>
                    </StatsCard>
                  </Grid>
                  <Grid item xs={12} sm={6} md={4}>
                    <StatsCard>
                      <CardContent>
                        <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                          <AchievementIcon color="secondary" sx={{ fontSize: 30, mr: 1 }} />
                          <Typography variant="h6" sx={{ fontWeight: 'bold' }}>Achievements</Typography>
                        </Box>
                        <Typography variant="h4">{achievements.filter(a => a.unlocked).length}</Typography>
                        <Typography variant="body2" color="textSecondary">Achievements unlocked so far.</Typography>
                      </CardContent>
                    </StatsCard>
                  </Grid>
                  <Grid item xs={12} sm={6} md={4}>
                    <StatsCard>
                      <CardContent>
                        <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                          <LevelUpIcon color="success" sx={{ fontSize: 30, mr: 1 }} />
                          <Typography variant="h6" sx={{ fontWeight: 'bold' }}>Current Level</Typography>
                        </Box>
                        <Typography variant="h4">{currentLevel}</Typography>
                        <Typography variant="body2" color="textSecondary">Your current progression level.</Typography>
                      </CardContent>
                    </StatsCard>
                  </Grid>
                </Grid>
              </GradientPaper>
            </Grow>

            <Grow in={true} timeout={1100}>
              <GradientPaper sx={{ p: 3, mb: 4 }}>
                <Typography variant="h5" sx={{ fontWeight: 'bold', mb: 3, color: 'var(--mui-palette-text-primary)' }}>
                  Game Progression Analytics
                </Typography>

                <Grid container spacing={3}>
                  <Grid item xs={12} sm={6}>
                    <Typography variant="body2" sx={{ color: alpha(theme.palette.text.primary, 0.8), mb: 1 }}>
                      Story Mode Progress {(user.story_progress ?? 0).toFixed(0)}%
                    </Typography>
                    <LinearProgress
                      variant="determinate"
                      value={user.story_progress ?? 0}
                      sx={{
                        height: 10,
                        borderRadius: 5,
                        bgcolor: alpha(theme.palette.text.primary, 0.1),
                        '& .MuiLinearProgress-bar': {
                          background: `linear-gradient(90deg, ${theme.palette.success.main}, ${theme.palette.success.light})`,
                        },
                      }}
                    />
                  </Grid>

                  <Grid item xs={12} sm={6} sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
                    <Box>
                      <Typography variant="body2" sx={{ color: alpha(theme.palette.text.primary, 0.8), mb: 0.5 }}>
                        Learning Mode
                      </Typography>
                      <Chip
                        label={user.learning_mode_gwa && user.learning_mode_gwa > 0 ? `Current GWA: ${user.learning_mode_gwa.toFixed(2)}` : 'Not Started'}
                        sx={{ bgcolor: alpha(theme.palette.secondary.main, 0.2), color: theme.palette.secondary.light, fontWeight: 'bold' }}
                      />
                    </Box>
                  </Grid>

                  <Grid item xs={12}>
                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                      <Chip label={`Python History Quiz: ${user.ch1_quiz_score ?? 0} / 5`} sx={{ bgcolor: alpha(theme.palette.primary.main, 0.2), color: theme.palette.primary.light }} />
                      <Chip label={`Story Challenges: ${user.challenges_completed ?? 0}`} sx={{ bgcolor: alpha(theme.palette.info.main, 0.2), color: theme.palette.info.light }} />
                      <Chip label={`College Professors Conquered: ${user.learning_modules_completed ?? 0} / 7`} sx={{ bgcolor: alpha(theme.palette.warning.main, 0.2), color: theme.palette.warning.light }} />
                      <Chip label={`Story GWA: ${(user.story_mode_gwa ?? 0) > 0 ? (user.story_mode_gwa ?? 0).toFixed(2) : 'N/A'}`} sx={{ bgcolor: alpha(theme.palette.secondary.main, 0.2), color: theme.palette.secondary.light, fontWeight: 'bold' }} />
                      <Chip label={`Thesis GWA: ${(user.thesis_gwa ?? 0) > 0 ? (user.thesis_gwa ?? 0).toFixed(2) : 'N/A'}`} sx={{ bgcolor: alpha(theme.palette.error.main, 0.2), color: theme.palette.error.light, fontWeight: 'bold' }} />
                      {(user.complete_gwa ?? 0) > 0 && (
                        <Chip label={`Overall GWA: ${(user.complete_gwa ?? 0).toFixed(2)}`} sx={{ bgcolor: alpha(theme.palette.success.main, 0.25), color: theme.palette.success.light, fontWeight: 'bold', border: `1px solid ${alpha(theme.palette.success.main, 0.4)}` }} />
                      )}
                      {user.ch1_did_remedial && (
                        <Chip label={`Python History Remedial: ${user.ch1_remedial_score ?? 0} / 5`} sx={{ bgcolor: alpha(theme.palette.error.main, 0.2), color: theme.palette.error.light }} />
                      )}
                    </Box>
                    <Typography variant="caption" sx={{ display: 'block', mt: 1.5, color: alpha(theme.palette.text.primary, 0.65) }}>
                      Challenge activity — {(['story', 'learning', 'dlc'] as const).map((mode) => {
                        const entries = (user.activity_summaries ?? []).filter((item) => item.mode === mode);
                        const completed = entries.filter((item) => item.status === 'completed').length;
                        return `${mode === 'dlc' ? 'DLC' : mode === 'story' ? 'Story' : 'Practice'}: ${completed} complete, ${entries.reduce((sum, item) => sum + item.attempt_count, 0)} attempts, ${entries.reduce((sum, item) => sum + item.hints_requested, 0)} hints`;
                      }).join(' · ')}. DLC progress: {user.dlc_progress?.shifts_completed ?? 0} shifts, {user.dlc_progress?.modules_cleared?.length ?? 0} modules cleared{user.dlc_progress?.promotion_rank ? `, rank ${user.dlc_progress.promotion_rank}` : ''}.
                    </Typography>
                    {(user.activity_summaries?.length ?? 0) > 0 && (
                      <Box sx={{ mt: 2 }}>
                        <Typography variant="subtitle2" sx={{ mb: 0.5 }}>Recent challenge activity</Typography>
                        {user.activity_summaries!.slice(-5).reverse().map((activity) => (
                          <Typography key={`${activity.mode}:${activity.activity_id}`} variant="caption" sx={{ display: 'block', color: alpha(theme.palette.text.primary, 0.7) }}>
                            {activity.activity_id} · {activity.mode} · {activity.status} · {activity.attempt_count} attempts · {activity.hints_requested} hints · {activity.updated_at}
                          </Typography>
                        ))}
                      </Box>
                    )}
                  </Grid>

                  <Grid item xs={12} sx={{ mt: 1 }}>
                    <Button
                      variant="outlined"
                      onClick={() => setDetailsOpen(true)}
                      sx={{ borderColor: alpha(theme.palette.text.primary, 0.3), color: "text.primary" }}
                    >
                      View Detailed Module Analytics
                    </Button>
                  </Grid>
                </Grid>
              </GradientPaper>
            </Grow>

            {/* ─── Leaderboard ─── */}
            <Grow in={true} timeout={1075}>
              <GradientPaper sx={{ p: 3, mb: 4 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
                  <Typography variant="h5" sx={{ fontWeight: 'bold', color: 'var(--mui-palette-text-primary)', display: 'flex', alignItems: 'center', gap: 1 }}>
                    <LeaderboardIcon /> Leaderboard
                  </Typography>
                  <Tabs
                    value={leaderboardScope}
                    onChange={(_, v) => {
                      setLeaderboardScope(v);
                      setLeaderboardLoading(true);
                      getLeaderboard(v).then(r => setLeaderboardEntries(r.entries)).catch(() => {}).finally(() => setLeaderboardLoading(false));
                    }}
                    sx={{ minHeight: 32, '& .MuiTab-root': { minHeight: 32, py: 0, color: alpha(theme.palette.text.primary, 0.6), fontSize: '0.8rem' }, '& .Mui-selected': { color: 'var(--mui-palette-primary-contrastText) !important' }, '& .MuiTabs-indicator': { bgcolor: theme.palette.primary.main } }}
                  >
                    <Tab label="My Classroom" value="classroom" />
                    <Tab label="Global" value="global" />
                  </Tabs>
                </Box>

                {leaderboardLoading ? (
                  <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress size={32} /></Box>
                ) : leaderboardEntries.length === 0 ? (
                  <Typography variant="body2" sx={{ color: alpha(theme.palette.text.primary, 0.5), textAlign: 'center', py: 3 }}>
                    {leaderboardScope === 'classroom' ? 'Enroll in a classroom to see rankings.' : 'No data yet.'}
                  </Typography>
                ) : (
                  <Box sx={{ maxHeight: 340, overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
                    {leaderboardEntries.slice(0, 3).map((entry) => {
                      const medals = ['🥇', '🥈', '🥉'];
                      const medal = entry.rank <= 3 ? medals[entry.rank - 1] : null;
                      return (
                        <Box
                          key={entry.rank}
                          sx={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 2,
                            px: 2,
                            py: 1.2,
                            borderRadius: 2,
                            mb: 0.5,
                            bgcolor: entry.is_self ? alpha(theme.palette.primary.main, 0.15) : 'transparent',
                            border: entry.is_self ? `1px solid ${alpha(theme.palette.primary.main, 0.3)}` : '1px solid transparent',
                            '&:hover': { bgcolor: alpha(theme.palette.text.primary, 0.04) },
                          }}
                        >
                          <Typography sx={{ fontWeight: 'bold', fontSize: medal ? '1.3rem' : '0.9rem', minWidth: 36, textAlign: 'center', color: medal ? "text.primary" : alpha(theme.palette.text.primary, 0.5) }}>
                            {medal || `#${entry.rank}`}
                          </Typography>
                          <Box sx={{ flex: 1 }}>
                            <Typography sx={{ fontWeight: entry.is_self ? 700 : 500, color: "text.primary", fontSize: '0.9rem' }}>
                              {entry.username} {entry.is_self && <Chip label="You" size="small" sx={{ ml: 1, height: 20, fontSize: '0.7rem', bgcolor: alpha(theme.palette.primary.main, 0.3), color: theme.palette.primary.light }} />}
                            </Typography>
                            <Typography variant="caption" sx={{ color: alpha(theme.palette.text.primary, 0.5) }}>
                              {entry.story_progress.toFixed(0)}% progress · {entry.achievements_count} badges
                            </Typography>
                          </Box>
                          <Chip
                            label={`${entry.total_xp} XP`}
                            size="small"
                            sx={{
                              fontWeight: 'bold',
                              bgcolor: entry.rank === 1 ? alpha('#FFD700', 0.2) : alpha(theme.palette.text.primary, 0.08),
                              color: entry.rank === 1 ? '#FFD700' : alpha(theme.palette.text.primary, 0.7),
                              border: entry.rank === 1 ? '1px solid rgba(255,215,0,0.3)' : 'none',
                            }}
                          />
                        </Box>
                      );
                    })}
                    
                    {leaderboardEntries.find(e => e.is_self && e.rank > 3) && (
                      <>
                        <Typography sx={{ color: alpha(theme.palette.text.primary, 0.3), textAlign: 'center', my: 0.5 }}>• • •</Typography>
                        {(() => {
                          const entry = leaderboardEntries.find(e => e.is_self && e.rank > 3)!;
                          return (
                            <Box
                              key={entry.rank}
                              sx={{
                                display: 'flex', alignItems: 'center', gap: 2, px: 2, py: 1.2, borderRadius: 2, mb: 0.5,
                                bgcolor: alpha(theme.palette.primary.main, 0.15),
                                border: `1px solid ${alpha(theme.palette.primary.main, 0.3)}`,
                                '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.2) },
                              }}
                            >
                              <Typography sx={{ fontWeight: 'bold', fontSize: '0.9rem', minWidth: 36, textAlign: 'center', color: alpha(theme.palette.text.primary, 0.7) }}>
                                #{entry.rank}
                              </Typography>
                              <Box sx={{ flex: 1 }}>
                                <Typography sx={{ fontWeight: 700, color: "text.primary", fontSize: '0.9rem' }}>
                                  {entry.username} <Chip label="You" size="small" sx={{ ml: 1, height: 20, fontSize: '0.7rem', bgcolor: alpha(theme.palette.primary.main, 0.3), color: theme.palette.primary.light }} />
                                </Typography>
                                <Typography variant="caption" sx={{ color: alpha(theme.palette.text.primary, 0.5) }}>
                                  {entry.story_progress.toFixed(0)}% progress · {entry.achievements_count} badges
                                </Typography>
                              </Box>
                              <Chip
                                label={`${entry.total_xp} XP`}
                                size="small"
                                sx={{
                                  fontWeight: 'bold',
                                  bgcolor: alpha(theme.palette.text.primary, 0.08),
                                  color: alpha(theme.palette.text.primary, 0.7),
                                }}
                              />
                            </Box>
                          );
                        })()}
                      </>
                    )}

                    <Button 
                      href="/leaderboard"
                      variant="outlined" 
                      fullWidth 
                      sx={{ 
                        mt: 2, 
                        color: theme.palette.primary.light, 
                        borderColor: alpha(theme.palette.primary.main, 0.3),
                        '&:hover': { borderColor: theme.palette.primary.main, bgcolor: alpha(theme.palette.primary.main, 0.05) },
                        textTransform: 'none',
                        fontWeight: 'bold'
                      }}
                    >
                      View Full Leaderboard ➔
                    </Button>
                  </Box>
                )}
              </GradientPaper>
            </Grow>

            <Grow in={true} timeout={1150}>
              <GradientPaper sx={{ p: 3, mb: 4 }}>
                <Typography variant="h5" sx={{ fontWeight: 'bold', mb: 1, color: 'var(--mui-palette-text-primary)', display: 'flex', alignItems: 'center', gap: 1 }}>
                  <CertIcon /> ECertificates
                </Typography>
                <Typography variant="body2" sx={{ color: alpha(theme.palette.text.primary, 0.6), mb: 3 }}>
                  Earn certificates by completing each topic's coursework.
                </Typography>

                {/* Name missing warning */}
                {(!user.first_name || !user.last_name) && (
                  <Alert severity="warning" sx={{ mb: 3, bgcolor: alpha(theme.palette.warning.main, 0.15) }}>
                    Please update your name in your profile to enable ECertificates with your full name.
                  </Alert>
                )}

                <Grid2 container spacing={2}>
                  {(user.certificates ?? []).map((cert: CertificateData) => {
                    const isGrand = cert.professor_key === 'grand';
                    const goldBorder = isGrand ? '#b8860b' : theme.palette.primary.main;

                    return (
                      <Grid2 size={{ xs: 12, sm: 6, md: isGrand ? 12 : 6 }} key={cert.id}>
                        <Card
                          sx={{
                            height: '100%',
                            borderRadius: 3,
                            position: 'relative',
                            overflow: 'hidden',
                            bgcolor: cert.completed
                              ? alpha(isGrand ? '#b8860b' : theme.palette.primary.main, 0.12)
                              : alpha(theme.palette.background.paper, 0.3),
                            border: cert.completed
                              ? `2px solid ${alpha(goldBorder, 0.5)}`
                              : `1px solid ${alpha(theme.palette.divider, 0.3)}`,
                            opacity: cert.completed ? 1 : 0.6,
                            transition: 'all 0.2s',
                            '&:hover': cert.completed ? { transform: 'translateY(-2px)', boxShadow: `0 6px 20px ${alpha(goldBorder, 0.3)}` } : {},
                          }}
                        >
                          {/* Top accent bar */}
                          <Box sx={{ height: 4, background: cert.completed ? `linear-gradient(90deg, ${goldBorder}, ${alpha(goldBorder, 0.5)})` : alpha(theme.palette.divider, 0.3) }} />

                          <CardContent sx={{ p: isGrand ? 3 : 2, textAlign: isGrand ? 'center' : 'left' }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5, justifyContent: isGrand ? 'center' : 'flex-start' }}>
                              {cert.completed ? (
                                <TrophyIcon sx={{ color: isGrand ? '#ffd700' : theme.palette.primary.light, fontSize: isGrand ? 32 : 24 }} />
                              ) : (
                                <LockIcon sx={{ color: alpha(theme.palette.text.primary, 0.3), fontSize: 24 }} />
                              )}
                              <Typography variant={isGrand ? 'h6' : 'subtitle1'} sx={{ fontWeight: 'bold', color: cert.completed ? "text.primary" : alpha(theme.palette.text.primary, 0.4) }}>
                                {cert.topic}
                              </Typography>
                            </Box>

                            {!isGrand && (
                              <Typography variant="caption" sx={{ color: cert.completed ? alpha(theme.palette.text.primary, 0.5) : alpha(theme.palette.text.primary, 0.25), display: 'block', mb: 1 }}>
                                {cert.professor}
                              </Typography>
                            )}

                            {cert.completed && cert.completed_at && (
                              <Typography variant="caption" sx={{ color: alpha(theme.palette.text.primary, 0.5), display: 'block', mb: 1.5 }}>
                                Completed: {new Date(cert.completed_at).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}
                              </Typography>
                            )}

                            {cert.completed ? (
                              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', justifyContent: isGrand ? 'center' : 'flex-start' }}>
                                <Button
                                  size="small"
                                  variant="outlined"
                                  startIcon={<TrophyIcon />}
                                  onClick={async () => {
                                    try {
                                      const { viewCertificate } = await import('../api/user');
                                      await viewCertificate(cert.professor_key);
                                    } catch (e) { console.error('View failed:', e); }
                                  }}
                                  sx={{
                                    textTransform: 'none', borderRadius: 2, fontSize: '0.75rem',
                                    borderColor: isGrand ? '#b8860b' : theme.palette.primary.main,
                                    color: isGrand ? '#ffd700' : theme.palette.primary.light,
                                    '&:hover': { borderColor: isGrand ? '#ffd700' : theme.palette.primary.light, bgcolor: alpha(isGrand ? '#b8860b' : theme.palette.primary.main, 0.1) },
                                  }}
                                >
                                  View
                                </Button>
                                <Button
                                  size="small"
                                  variant="contained"
                                  startIcon={downloading === cert.professor_key ? <CircularProgress size={16} color="inherit" /> : <DownloadIcon />}
                                  disabled={downloading === cert.professor_key}
                                  onClick={async () => {
                                    setDownloading(cert.professor_key);
                                    try { await downloadCertificate(cert.professor_key); }
                                    catch (e) { console.error('Download failed:', e); }
                                    finally { setDownloading(null); }
                                  }}
                                  sx={{
                                    textTransform: 'none', borderRadius: 2, fontSize: '0.75rem',
                                    bgcolor: isGrand ? '#b8860b' : theme.palette.primary.main,
                                    '&:hover': { bgcolor: isGrand ? '#8b6914' : theme.palette.primary.dark },
                                  }}
                                >
                                  Download PDF
                                </Button>
                              </Box>
                            ) : (
                              <Typography variant="caption" sx={{ color: alpha(theme.palette.text.primary, 0.3), fontStyle: 'italic' }}>
                                {isGrand ? 'Complete all 7 topics to unlock' : `Complete ${cert.topic} to unlock`}
                              </Typography>
                            )}
                          </CardContent>
                        </Card>
                      </Grid2>
                    );
                  })}
                </Grid2>
              </GradientPaper>
            </Grow>

            <Grow in={true} timeout={1200}>
              <GradientPaper sx={{ p: 3 }}>
                <Typography variant="h5" sx={{ fontWeight: 'bold', mb: 3, color: 'var(--mui-palette-text-primary)' }}>Recent Achievements</Typography>
                {isAchievementsLoading ? (
                  <Box sx={{ display: 'flex', justifyContent: 'center', p: 3 }}><CircularProgress /></Box>
                ) : achievements.length > 0 ? (
                  <Grid container spacing={2}>
                    {achievements.map((ach) => (
                      <Grid item xs={12} sm={6} md={4} key={ach.id}>
                        <Card 
                          variant="outlined" 
                          sx={{ 
                            height: '100%', 
                            display: 'flex', 
                            flexDirection: 'column',
                            bgcolor: ach.unlocked ? alpha(theme.palette.secondary.main, 0.1) : alpha(theme.palette.text.primary, 0.02),
                            borderColor: ach.unlocked ? alpha(theme.palette.secondary.main, 0.3) : alpha(theme.palette.text.primary, 0.1),
                            transition: 'all 0.3s',
                            opacity: ach.unlocked ? 1 : 0.6,
                            '&:hover': {
                              opacity: 1,
                              transform: ach.unlocked ? 'translateY(-2px)' : 'none'
                            }
                          }}
                        >
                          <CardContent sx={{ flexGrow: 1, display: 'flex', alignItems: 'flex-start', gap: 2, p: 2 }}>
                            <Avatar 
                              sx={{ 
                                bgcolor: ach.unlocked ? theme.palette.secondary.main : alpha(theme.palette.text.primary, 0.1),
                                color: ach.unlocked ? "text.primary" : alpha(theme.palette.text.primary, 0.4),
                                width: 48, 
                                height: 48 
                              }}
                            >
                              {ach.unlocked ? <AchievementIcon /> : <LockIcon />}
                            </Avatar>
                            <Box sx={{ flexGrow: 1 }}>
                              <Typography variant="subtitle1" sx={{ fontWeight: 'bold', color: ach.unlocked ? "text.primary" : alpha(theme.palette.text.primary, 0.5), lineHeight: 1.2, mb: 0.5 }}>
                                {ach.name}
                              </Typography>
                              <Typography variant="body2" sx={{ color: alpha(theme.palette.text.primary, 0.7), mb: 1, fontSize: '0.8rem' }}>
                                {ach.unlocked ? ach.description : "Keep playing to discover this achievement!"}
                              </Typography>
                              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 'auto' }}>
                                <Chip 
                                  label={`+${ach.xp_reward} XP`} 
                                  size="small" 
                                  sx={{ 
                                    height: 20, 
                                    fontSize: '0.7rem',
                                    bgcolor: ach.unlocked ? alpha(theme.palette.secondary.main, 0.2) : alpha(theme.palette.text.primary, 0.1),
                                    color: ach.unlocked ? theme.palette.secondary.light : alpha(theme.palette.text.primary, 0.4)
                                  }} 
                                />
                                {ach.unlocked && ach.date_unlocked && (
                                  <Typography variant="caption" sx={{ color: alpha(theme.palette.text.primary, 0.5), fontSize: '0.7rem' }}>
                                    {new Date(ach.date_unlocked).toLocaleDateString()}
                                  </Typography>
                                )}
                              </Box>
                            </Box>
                          </CardContent>
                        </Card>
                      </Grid>
                    ))}
                  </Grid>
                ) : (
                  <Typography variant="body1" sx={{ color: alpha(theme.palette.text.primary, 0.8), p: 2 }}>No achievements found on the server.</Typography>
                )}
              </GradientPaper>
            </Grow>
          </Grid>
        </Grid>

        {/* Unenroll Dialog */}
        <Dialog open={unenrollDialogOpen} onClose={() => setUnenrollDialogOpen(false)} PaperProps={{ sx: { bgcolor: "background.paper", color: "text.primary" } }}>
          <DialogTitle>Unenroll Classroom</DialogTitle>
          <DialogContent>
            <DialogContentText sx={{ color: alpha(theme.palette.text.primary, 0.8) }}>
              Are you sure you want to unenroll from <strong>{user.profile?.classroom_name}</strong>? You will lose access to the teacher's dashboard, but you will keep your game progress.
            </DialogContentText>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setUnenrollDialogOpen(false)} sx={{ color: "text.primary" }} disabled={unenrolling}>Cancel</Button>
            <Button onClick={handleUnenroll} variant="contained" color="error" disabled={unenrolling}>
              {unenrolling ? <CircularProgress size={24} /> : 'Unenroll'}
            </Button>
          </DialogActions>
        </Dialog>

        {/* Detailed Godot Transcript Dialog */}
        <Dialog
          open={detailsOpen}
          onClose={() => setDetailsOpen(false)}
          maxWidth="sm"
          fullWidth
          PaperProps={{
            sx: { bgcolor: "background.paper", color: "text.primary", border: `1px solid ${alpha(theme.palette.text.primary, 0.1)}` }
          }}
        >
          <DialogTitle sx={{ borderBottom: `1px solid ${alpha(theme.palette.text.primary, 0.1)}`, pb: 2 }}>
            <Typography variant="h6" sx={{ color: "text.primary", fontWeight: 'bold', mb: 2 }}>
              Detailed Module Diagnostics for @{user.username}
            </Typography>
            {user.detailed_grades && user.detailed_grades.length > 0 && (
              <Box sx={{ p: 2, bgcolor: alpha(theme.palette.secondary.main, 0.1), borderRadius: 2, border: `1px solid ${alpha(theme.palette.secondary.main, 0.3)}`, display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
                <Box>
                  <Typography variant="subtitle1" sx={{ fontWeight: 'bold', color: theme.palette.secondary.light }}>Cumulative Grade Averages</Typography>
                </Box>
                <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                  <Box sx={{ textAlign: 'center' }}>
                    <Typography variant="caption" sx={{ color: alpha(theme.palette.text.primary, 0.5), display: 'block' }}>Story GWA</Typography>
                    <Typography variant="h6" sx={{ fontWeight: 'bold', color: "text.primary" }}>{(user.story_mode_gwa ?? 0) > 0 ? (user.story_mode_gwa ?? 0).toFixed(2) : 'N/A'}</Typography>
                  </Box>
                  <Box sx={{ textAlign: 'center' }}>
                    <Typography variant="caption" sx={{ color: alpha(theme.palette.text.primary, 0.5), display: 'block' }}>Thesis GWA</Typography>
                    <Typography variant="h6" sx={{ fontWeight: 'bold', color: theme.palette.error.light }}>{(user.thesis_gwa ?? 0) > 0 ? (user.thesis_gwa ?? 0).toFixed(2) : 'N/A'}</Typography>
                  </Box>
                  <Box sx={{ textAlign: 'center' }}>
                    <Typography variant="caption" sx={{ color: alpha(theme.palette.text.primary, 0.5), display: 'block' }}>Overall GWA</Typography>
                    <Typography variant="h6" sx={{ fontWeight: 'bold', color: theme.palette.success.light }}>{(user.complete_gwa ?? 0) > 0 ? (user.complete_gwa ?? 0).toFixed(2) : 'N/A'}</Typography>
                  </Box>
                </Box>
              </Box>
            )}
          </DialogTitle>
          <DialogContent sx={{ py: 3 }}>
            {/* ── Story Mode Grades Section ── */}
            <Typography variant="h6" sx={{ fontWeight: 'bold', color: theme.palette.warning.light, mb: 2, borderBottom: `1px solid ${alpha(theme.palette.warning.main, 0.3)}`, pb: 1 }}>
              📖 Story Mode Grades
            </Typography>
            {!user.detailed_grades || user.detailed_grades.length === 0 ? (
              <Typography sx={{ color: alpha(theme.palette.text.primary, 0.6), mb: 3 }}>No story mode grades yet.</Typography>
            ) : (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mb: 4 }}>
                {user.detailed_grades.map((prof: any, idx: number) => (
                  <Box key={idx} sx={{ p: 2, bgcolor: alpha(theme.palette.text.primary, 0.05), borderRadius: 2 }}>
                    <Typography variant="subtitle1" sx={{ fontWeight: 'bold', color: theme.palette.primary.light, mb: 1 }}>{prof.professor}</Typography>
                    <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 1 }}>
                      <Box>
                        <Typography variant="caption" sx={{ color: alpha(theme.palette.text.primary, 0.5), display: 'block' }}>Final Grade</Typography>
                        <Typography variant="body2" sx={{ fontWeight: 'bold', color: prof.grade === 'Not Attempted' ? alpha(theme.palette.text.primary, 0.3) : "text.primary" }}>{prof.grade}</Typography>
                      </Box>
                      <Box>
                        <Typography variant="caption" sx={{ color: alpha(theme.palette.text.primary, 0.5), display: 'block' }}>Retakes</Typography>
                        <Typography variant="body2" sx={{ fontWeight: 'bold', color: prof.retakes === 'Not Attempted' ? alpha(theme.palette.text.primary, 0.3) : "text.primary" }}>{prof.retakes}</Typography>
                      </Box>
                      <Box>
                        <Typography variant="caption" sx={{ color: alpha(theme.palette.text.primary, 0.5), display: 'block' }}>Removal Passed</Typography>
                        <Typography variant="body2" sx={{ fontWeight: 'bold', color: prof.removal_exam === 'Not Attempted' ? alpha(theme.palette.text.primary, 0.3) : "text.primary" }}>
                          {prof.removal_exam === true ? "Passed" : (prof.grade === 5.0 && prof.retakes > 0) ? "Failed" : "N/A"}
                        </Typography>
                      </Box>
                    </Box>
                    {prof.ai_data && prof.grade !== 'Not Attempted' && (() => {
                      const aiLabels: Record<string, string> = {
                        'Professor Query': '🤖 AI Relationship Minigame',
                        'Professor Syntax': '🤖 AI Data Type Detective',
                        'Professor View': '🤖 AI URL Router Minigame',
                        'Professor Auth': '🤖 AI ID Checker Minigame',
                        'Professor REST': '🤖 AI HTTP Verbs Minigame',
                      };
                      const label = aiLabels[prof.professor] || '🤖 AI Minigame';
                      const hasSkips = Object.entries(prof.ai_data).some(([k, v]) => k.includes('skipped') && v === true);
                      return (
                      <Box sx={{ mt: 2, pt: 1, borderTop: `1px solid ${alpha(theme.palette.text.primary, 0.1)}` }}>
                        <Typography variant="caption" sx={{ color: theme.palette.info.light, fontWeight: 'bold', display: 'block', mb: 1 }}>
                          {label} Status
                        </Typography>
                        {prof.ai_data.ai_fully_offline ? (
                          <Typography variant="body2" sx={{ color: theme.palette.error.main, fontWeight: 'bold' }}>❌ Fully Offline (Auto-Skipped)</Typography>
                        ) : hasSkips ? (
                          <Typography variant="body2" sx={{ color: theme.palette.warning.main, fontWeight: 'bold' }}>⚠️ Partial Connection (Some Auto-Skipped)</Typography>
                        ) : (
                          <Typography variant="body2" sx={{ color: theme.palette.success.main, fontWeight: 'bold' }}>✅ Online — Completed</Typography>
                        )}
                      </Box>
                      );
                    })()}
                  </Box>
                ))}
              </Box>
            )}

            {/* ── Learning Mode Grades Section ── */}
            <Typography variant="h6" sx={{ fontWeight: 'bold', color: theme.palette.info.light, mb: 2, borderBottom: `1px solid ${alpha(theme.palette.info.main, 0.3)}`, pb: 1 }}>
              📚 Learning Mode Grades
            </Typography>
            {!user.learning_mode_detailed_grades || user.learning_mode_detailed_grades.length === 0 ? (
              <Typography sx={{ color: alpha(theme.palette.text.primary, 0.6) }}>No learning mode grades yet. Play professors in Learning Mode to see grades here.</Typography>
            ) : (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                {user.learning_mode_detailed_grades.map((entry: any, idx: number) => (
                  <Box key={idx} sx={{ p: 1.5, bgcolor: alpha(theme.palette.info.main, 0.08), borderRadius: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="body2" sx={{ color: theme.palette.info.light, fontWeight: 'bold' }}>{entry.professor}</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 'bold', color: "text.primary" }}>{entry.label || entry.grade}</Typography>
                  </Box>
                ))}
              </Box>
            )}

            {/* ── Thesis Defense Status ── */}
            <Divider sx={{ my: 3, borderColor: alpha(theme.palette.text.primary, 0.1) }} />
            <Typography variant="h6" sx={{ fontWeight: 'bold', color: theme.palette.error.light, mb: 2, borderBottom: `1px solid ${alpha(theme.palette.error.main, 0.3)}`, pb: 1 }}>
              🎓 Thesis Defense Status
            </Typography>
            {user.thesis_status ? (
              <Box sx={{ mb: 2 }}>
                <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
                  <Chip
                    label={`Progress: ${user.thesis_status.progress}/3 Panelists`}
                    sx={{ bgcolor: alpha(theme.palette.error.main, 0.15), color: theme.palette.error.light, fontWeight: 'bold' }}
                  />
                  <Chip
                    label={user.thesis_status.completed ? '✅ Thesis Defended' : '❌ Not Yet Defended'}
                    sx={{ bgcolor: user.thesis_status.completed ? alpha(theme.palette.success.main, 0.15) : alpha(theme.palette.text.primary, 0.05), color: user.thesis_status.completed ? theme.palette.success.light : alpha(theme.palette.text.primary, 0.5), fontWeight: 'bold' }}
                  />
                  {user.thesis_status.completed_at && (
                    <Chip
                      label={`Defended: ${new Date(user.thesis_status.completed_at).toLocaleDateString()}`}
                      size="small"
                      sx={{ bgcolor: alpha(theme.palette.text.primary, 0.05), color: alpha(theme.palette.text.primary, 0.6) }}
                    />
                  )}
                </Box>
              </Box>
            ) : (
              <Typography sx={{ color: alpha(theme.palette.text.primary, 0.5) }}>No thesis data yet.</Typography>
            )}
          </DialogContent>
          <DialogActions sx={{ borderTop: `1px solid ${alpha(theme.palette.text.primary, 0.1)}`, p: 2 }}>
            <Button onClick={() => setDetailsOpen(false)} sx={{ color: "text.primary" }}>Close Menu</Button>
          </DialogActions>
        </Dialog>

        {/* ── Announcements Dialog ── */}
        <Dialog open={annDialog} onClose={() => setAnnDialog(false)} maxWidth="sm" fullWidth
          PaperProps={{ sx: { bgcolor: "background.paper", color: "text.primary", borderRadius: 3, border: `1px solid ${alpha('#256d4f', 0.3)}` } }}>
          <DialogTitle sx={{ fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: 1 }}>
            <CampaignIcon sx={{ color: '#315a7d' }} /> Announcements
          </DialogTitle>
          <Box sx={{ borderBottom: 1, borderColor: alpha(theme.palette.text.primary, 0.1), px: 3 }}>
            <Tabs value={annTab} onChange={(_, v) => setAnnTab(v)} sx={{ '& .MuiTab-root': { color: alpha(theme.palette.text.primary, 0.6), textTransform: 'none', fontWeight: 600 }, '& .Mui-selected': { color: '#256d4f !important' }, '& .MuiTabs-indicator': { bgcolor: '#256d4f' } }}>
              <Tab label="Platform" />
              <Tab label="Classroom" />
            </Tabs>
          </Box>
          <DialogContent sx={{ minHeight: 300, display: 'flex', flexDirection: 'column', gap: 1.5, p: 3 }}>
            {announcements.filter(a => annTab === 0 ? a.announcement_type === 'platform' : a.announcement_type === 'classroom').length === 0 ? (
              <Box sx={{ textAlign: 'center', py: 4 }}>
                <Typography sx={{ color: alpha(theme.palette.text.primary, 0.5) }}>No announcements in this category.</Typography>
              </Box>
            ) : (
              announcements.filter(a => annTab === 0 ? a.announcement_type === 'platform' : a.announcement_type === 'classroom').map((a) => {
                const isRead = readIds.includes(a.id);
                const isExpanded = expandedAnnId === a.id;
                return (
                  <Grow in key={a.id} timeout={400}>
                    <Paper
                      sx={{
                        p: 2, bgcolor: alpha(theme.palette.text.primary, 0.05), borderRadius: 2,
                        border: `1px solid ${isRead ? alpha(theme.palette.text.primary, 0.05) : '#256d4f'}`,
                        cursor: 'pointer', transition: 'all 0.2s',
                        '&:hover': { borderColor: alpha('#256d4f', 0.5) },
                      }}
                      onClick={() => {
                        setExpandedAnnId(isExpanded ? null : a.id);
                        if (!isRead) {
                          const updated = [...readIds, a.id];
                          setReadIds(updated);
                          localStorage.setItem('dq_read_announcements', JSON.stringify(updated));
                        }
                      }}
                    >
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          {!isRead && <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#256d4f', flexShrink: 0 }} />}
                          <Typography variant="subtitle2" sx={{ color: "text.primary", fontWeight: isRead ? 400 : 700 }}>{a.title}</Typography>
                          {a.announcement_type === 'classroom' && a.target_classrooms[0] && (
                            <Chip label={a.target_classrooms[0].name} size="small" sx={{ bgcolor: alpha('#256d4f', 0.2), color: '#256d4f', fontWeight: 600, fontSize: '0.65rem' }} />
                          )}
                        </Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Typography variant="caption" sx={{ color: alpha(theme.palette.text.primary, 0.4) }}>
                            {new Date(a.created_at).toLocaleDateString()}
                          </Typography>
                          <ExpandMoreIcon sx={{ color: 'var(--mui-palette-text-secondary)', transform: isExpanded ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s', fontSize: 18 }} />
                        </Box>
                      </Box>
                      {isExpanded && (
                        <Box sx={{ mt: 1.5, pl: 2, borderLeft: '2px solid', borderColor: alpha('#256d4f', 0.3) }}>
                          <Typography variant="body2" sx={{ color: alpha(theme.palette.text.primary, 0.8) }}>{a.body}</Typography>
                          <Typography variant="caption" sx={{ color: alpha(theme.palette.text.primary, 0.4), mt: 1, display: 'block' }}>by {a.author_name}</Typography>
                        </Box>
                      )}
                    </Paper>
                  </Grow>
                );
              })
            )}
          </DialogContent>
          <DialogActions sx={{ borderTop: `1px solid ${alpha(theme.palette.text.primary, 0.1)}`, p: 2 }}>
            <Button onClick={() => setAnnDialog(false)} sx={{ color: "text.primary" }}>Close</Button>
          </DialogActions>
        </Dialog>


        {/* Give Feedback CTA */}
        <Box sx={{ mt: 4, textAlign: 'center' }}>
          <Button
            variant="outlined"
            href="/feedback"
            startIcon={<span role="img" aria-label="feedback">💬</span>}
            sx={{
              color: alpha(theme.palette.text.primary, 0.7),
              borderColor: alpha(theme.palette.text.primary, 0.2),
              borderRadius: 3,
              textTransform: 'none',
              px: 3,
              '&:hover': {
                borderColor: alpha(theme.palette.text.primary, 0.4),
                bgcolor: alpha(theme.palette.text.primary, 0.05),
              },
            }}
          >
            Give Feedback
          </Button>
        </Box>
      </Container>
    </Box>
  );
};

export default Dashboard;

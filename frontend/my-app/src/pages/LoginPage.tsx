import React, { useState, ChangeEvent, FormEvent, useEffect, useRef } from 'react';
import './LoginPage.css';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { setToken, getToken } from '../utils/auth';
import NavBar from './NavBar';
import Footer from './Footer';
import contactIcon from '../images/contact.png';

interface LoginPageProps {}

const ForgotPassword: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setMsg('');
    setError('');

    if (!email || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }

    setLoading(true);

    try {
      const res = await fetch('http://127.0.0.1:8000/api/password-reset/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.detail || 'Failed to send reset email.');
      }

      setMsg(data.message || 'Password reset link sent to your email!');
      setEmail('');
    } catch (err) {
      if (err instanceof Error) setError(err.message);
      else setError('Unknown error occurred');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="forgot-password-modal"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0,0,0,0.5)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 9999,
        padding: '10px',
        boxSizing: 'border-box',
      }}
    >
      <div
        style={{
          background: 'white',
          padding: '20px',
          borderRadius: '8px',
          width: '100%',
          maxWidth: '500px',
          boxShadow: '0 2px 10px rgba(0,0,0,0.3)',
        }}
      >
        <img src={require('../images/logo.png')} className="logo" alt="Logo" />
        <h2 style={{ fontSize: '1.5rem', marginBottom: '20px', textAlign: 'center' }}>
          Forgot Password
        </h2>
        <form onSubmit={handleSubmit}>
          <input
            type="email"
            placeholder="Enter your email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            style={{
              width: '100%',
              padding: '12px',
              marginBottom: '12px',
              fontSize: '1rem',
              borderRadius: '4px',
              border: '1px solid #ccc',
              boxSizing: 'border-box',
            }}
          />
          {msg && <p style={{ color: 'green', fontSize: '0.9rem' }}>{msg}</p>}
          {error && <p style={{ color: 'red', fontSize: '0.9rem' }}>{error}</p>}
          <button
            type="submit"
            disabled={loading}
            style={{
              width: '100%',
              padding: '12px',
              fontSize: '1rem',
              backgroundColor: '#4CAF50',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: loading ? 'not-allowed' : 'pointer',
            }}
          >
            {loading ? 'Sending...' : 'Send Reset Email'}
          </button>
          <button
            type="button"
            onClick={onClose}
            style={{
              marginTop: '10px',
              width: '100%',
              padding: '12px',
              fontSize: '1rem',
              backgroundColor: '#f44336',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
            }}
          >
            Cancel
          </button>
        </form>
      </div>
    </div>
  );
};

interface Post {
  id: number;
  title: string;
  body: string;
}

interface BlogStory {
  id: number;
  title: string;
  content: string;
  author: string;
  date: string;
  category: string;
  readTime: string;
  image?: string;
  isRealPost?: boolean; // Flag to indicate if this is a real post from the database
}

interface Comment {
  id: number;
  blog_id: number;
  user: string;
  user_id?: number; // Add user_id to check ownership
  username: string;
  content: string;
  created_at: string;
  is_admin?: boolean;
}

interface User {
  id: number;
  username: string;
  email: string;
  is_staff?: boolean;
}

interface NewsItem {
  id: number;
  title: string;
  content: string;
  created_at: string;
  is_published?: boolean;
}

interface AlertItem {
  id: number;
  title: string;
  message: string;
  severity: string;
  created_at: string;
  is_active?: boolean;
}

interface MediaItem {
  id: number;
  title: string;
  description: string;
  imageUrl: string;
  type: 'image' | 'video';
  date?: string;
}

const LoginPage: React.FC<LoginPageProps> = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [searchParams] = useSearchParams();
  const [viewOnly, setViewOnly] = useState(true); // ✅ Start in View Only mode
  
  // State for Bulletin Board, News, and Blogs
  const [bulletinPosts, setBulletinPosts] = useState<Post[]>([]);
  const [newsItems, setNewsItems] = useState<NewsItem[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [mediaItems, setMediaItems] = useState<MediaItem[]>([]);
  const [blogStories, setBlogStories] = useState<BlogStory[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedMedia, setSelectedMedia] = useState<MediaItem | null>(null);
  const [selectedBlog, setSelectedBlog] = useState<BlogStory | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const mediaGalleryRef = useRef<HTMLDivElement>(null);
  const [user, setUser] = useState<User | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [commentLoading, setCommentLoading] = useState(false);
  const [fetchingComments, setFetchingComments] = useState(false);

  const navigate = useNavigate();

  // Helper function to calculate scroll position
  const calculateScrollPosition = (pageNum: number, gallery: HTMLDivElement | null): number => {
    if (!gallery) return 0;
    
    const firstCard = gallery.querySelector('.media-card-horizontal') as HTMLElement;
    if (firstCard) {
      const cardWidth = firstCard.offsetWidth;
      const gap = 20;
      const cardsPerPage = 5;
      // Calculate the position of the first card of the requested page
      // Page 1: item 0, Page 2: item 5, Page 3: item 10, etc.
      const firstItemIndex = (pageNum - 1) * cardsPerPage;
      // Scroll to the position of that first card
      // Account for padding (20px on each side = 40px total)
      const padding = 20;
      return firstItemIndex * (cardWidth + gap) + padding;
    }
    // Fallback calculation
    const cardWidth = 300;
    const gap = 20;
    const cardsPerPage = 5;
    const firstItemIndex = (pageNum - 1) * cardsPerPage;
    const padding = 20;
    return firstItemIndex * (cardWidth + gap) + padding;
  };

  // Check if form parameter is present to skip view-only mode
  useEffect(() => {
    const showForm = searchParams.get('form') === 'true';
    if (showForm) {
      setViewOnly(false);
    }
  }, [searchParams]);

  // Fetch Bulletin Board, News, Alerts, and Media
  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        // Fetch bulletin board posts (public endpoint)
        const postsRes = await fetch('http://127.0.0.1:8000/api/posts/');
        const postsData: Post[] = postsRes.ok ? await postsRes.json() : [];

        // Fetch news (public endpoint - read only)
        const newsRes = await fetch('http://127.0.0.1:8000/api/news/');
        const newsData: NewsItem[] = newsRes.ok ? await newsRes.json() : [];

        // Fetch alerts (public endpoint - read only)
        const alertsRes = await fetch('http://127.0.0.1:8000/api/alerts/');
        const alertsData: AlertItem[] = alertsRes.ok ? await alertsRes.json() : [];

        // Fetch houses with images for media gallery
        const housesRes = await fetch('http://127.0.0.1:8000/api/guest/houses/');
        const housesData = housesRes.ok ? await housesRes.json() : [];

        setBulletinPosts(postsData.slice(0, 3)); // Show latest 3 posts
        setNewsItems(newsData.filter(item => item.is_published !== false).slice(0, 3)); // Show latest 3 published news
        setAlerts(alertsData.filter(item => item.is_active !== false).slice(0, 3)); // Show latest 3 active alerts

        // Create dummy blog stories with enhanced content
        const dummyBlogs: BlogStory[] = [
          {
            id: 1,
            title: 'Building a Stronger Community: Our Journey Together',
            content: 'At Happy Homes, we believe that a house becomes a home when neighbors become friends. Over the past year, we\'ve witnessed incredible community spirit through our various events, from summer barbecues to holiday celebrations. This blog post shares heartwarming stories of how our residents have come together to create lasting friendships and support each other through life\'s ups and downs. Join us as we celebrate the bonds that make Happy Homes more than just a place to live—it\'s a place to thrive.',
            author: 'Maria Santos',
            date: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(), // 2 days ago
            category: 'Community',
            readTime: '5 min read',
            image: require('../images/house123.png'),
          },
          {
            id: 2,
            title: 'Sustainable Living: Green Initiatives in Our Community',
            content: 'Happy Homes is committed to environmental sustainability and green living. We\'ve recently implemented several eco-friendly initiatives including solar panel installations, community gardens, and recycling programs. Our residents have embraced these changes wholeheartedly, and we\'re proud to share our progress. Learn about how small changes in our daily lives can make a big impact on our planet, and discover the green features that make Happy Homes a leader in sustainable community living.',
            author: 'John Martinez',
            date: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(), // 5 days ago
            category: 'Sustainability',
            readTime: '7 min read',
            image: require('../images/house123.png'),
          },
          {
            id: 3,
            title: 'Safety First: Security Updates and Neighborhood Watch',
            content: 'Your safety and security are our top priorities at Happy Homes. We\'re excited to announce the launch of our enhanced security system and the formation of a neighborhood watch program. This comprehensive guide covers everything you need to know about our new security features, how to participate in the watch program, and tips for keeping your home and family safe. Together, we can create a secure environment where everyone feels protected and at peace.',
            author: 'Sarah Johnson',
            date: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(), // 7 days ago
            category: 'Safety',
            readTime: '6 min read',
            image: require('../images/house123.png'),
          },
        ];

        // Use API posts if available, otherwise use dummy blogs
        if (postsData.length > 0) {
          const convertedBlogs: BlogStory[] = postsData.slice(0, 3).map((post, index) => ({
            id: post.id,
            title: post.title,
            content: post.body,
            author: 'Community Admin',
            date: new Date().toISOString(),
            category: 'Community',
            readTime: `${Math.ceil(post.body.length / 200)} min read`,
            image: require('../images/house123.png'),
            isRealPost: true, // Mark as real post from database
          }));
          setBlogStories(convertedBlogs);
        } else {
          // Mark dummy blogs as not real posts
          const dummyBlogsWithFlag = dummyBlogs.map(blog => ({ ...blog, isRealPost: false }));
          setBlogStories(dummyBlogsWithFlag);
        }

        // Create media items from houses with images
        const media: MediaItem[] = housesData
          .filter((house: any) => house.image)
          .slice(0, 6)
          .map((house: any, index: number) => ({
            id: house.id || index,
            title: house.title || `House ${house.id}`,
            description: house.description || house.location || 'Beautiful home in Happy Homes community',
            imageUrl: house.image.startsWith('http') ? house.image : `http://127.0.0.1:8000${house.image}`,
            type: 'image' as const,
            date: house.created_at || new Date().toISOString(),
          }));

        // Create template media items (30 items for 10 sections with 3 items each)
        const sampleImage = require('../images/house123.png');
        const templateItems: MediaItem[] = [
          {
            id: 1,
            title: 'Community Pool',
            description: 'Our beautiful community swimming pool, perfect for family fun and relaxation.',
            imageUrl: sampleImage,
            type: 'image',
          },
          {
            id: 2,
            title: 'Clubhouse',
            description: 'Modern clubhouse facility available for events and gatherings.',
            imageUrl: sampleImage,
            type: 'image',
          },
          {
            id: 3,
            title: 'Basketball Court',
            description: 'Well-maintained basketball court for sports enthusiasts.',
            imageUrl: sampleImage,
            type: 'image',
          },
          {
            id: 4,
            title: 'Playground',
            description: 'Safe and fun playground area for children to enjoy.',
            imageUrl: sampleImage,
            type: 'image',
          },
          {
            id: 5,
            title: 'Garden Area',
            description: 'Beautifully landscaped gardens throughout the community.',
            imageUrl: sampleImage,
            type: 'image',
          },
          {
            id: 6,
            title: 'Walking Paths',
            description: 'Scenic walking paths for morning and evening strolls.',
            imageUrl: sampleImage,
            type: 'image',
          },
          {
            id: 7,
            title: 'Fitness Center',
            description: 'State-of-the-art fitness center with modern equipment.',
            imageUrl: sampleImage,
            type: 'image',
          },
          {
            id: 8,
            title: 'Community Park',
            description: 'Spacious park area for outdoor activities and picnics.',
            imageUrl: sampleImage,
            type: 'image',
          },
          {
            id: 9,
            title: 'Security Gate',
            description: '24/7 security with controlled access for residents safety.',
            imageUrl: sampleImage,
            type: 'image',
          },
          {
            id: 10,
            title: 'Parking Area',
            description: 'Well-organized parking spaces for residents and visitors.',
            imageUrl: sampleImage,
            type: 'image',
          },
          {
            id: 11,
            title: 'Event Hall',
            description: 'Large event hall perfect for celebrations and gatherings.',
            imageUrl: sampleImage,
            type: 'image',
          },
          {
            id: 12,
            title: 'Children Play Area',
            description: 'Dedicated safe play area designed for young children.',
            imageUrl: sampleImage,
            type: 'image',
          },
          {
            id: 13,
            title: 'BBQ Area',
            description: 'Outdoor BBQ facilities for family cookouts and parties.',
            imageUrl: sampleImage,
            type: 'image',
          },
          {
            id: 14,
            title: 'Tennis Court',
            description: 'Professional tennis court for sports enthusiasts.',
            imageUrl: sampleImage,
            type: 'image',
          },
          {
            id: 15,
            title: 'Jogging Track',
            description: 'Dedicated jogging track for fitness and wellness.',
            imageUrl: sampleImage,
            type: 'image',
          },
          {
            id: 16,
            title: 'Community Library',
            description: 'Quiet reading space with collection of books and magazines.',
            imageUrl: sampleImage,
            type: 'image',
          },
          {
            id: 17,
            title: 'Meditation Garden',
            description: 'Peaceful garden space for relaxation and meditation.',
            imageUrl: sampleImage,
            type: 'image',
          },
          {
            id: 18,
            title: 'Kids Splash Pad',
            description: 'Fun water play area for children during hot days.',
            imageUrl: sampleImage,
            type: 'image',
          },
          {
            id: 19,
            title: 'Outdoor Gym',
            description: 'Open-air fitness equipment for outdoor workouts.',
            imageUrl: sampleImage,
            type: 'image',
          },
          {
            id: 20,
            title: 'Community Garden',
            description: 'Shared garden space for residents to grow vegetables.',
            imageUrl: sampleImage,
            type: 'image',
          },
          {
            id: 21,
            title: 'Dog Park',
            description: 'Designated area for pets to play and exercise.',
            imageUrl: sampleImage,
            type: 'image',
          },
          {
            id: 22,
            title: 'Bike Path',
            description: 'Safe cycling paths throughout the community.',
            imageUrl: sampleImage,
            type: 'image',
          },
          {
            id: 23,
            title: 'Picnic Area',
            description: 'Covered picnic areas with tables and benches.',
            imageUrl: sampleImage,
            type: 'image',
          },
          {
            id: 24,
            title: 'Amphitheater',
            description: 'Outdoor stage for community events and performances.',
            imageUrl: sampleImage,
            type: 'image',
          },
          {
            id: 25,
            title: 'Game Room',
            description: 'Indoor game room with billiards and table games.',
            imageUrl: sampleImage,
            type: 'image',
          },
          {
            id: 26,
            title: 'Yoga Studio',
            description: 'Dedicated space for yoga and wellness classes.',
            imageUrl: sampleImage,
            type: 'image',
          },
          {
            id: 27,
            title: 'Swimming Pool Deck',
            description: 'Spacious pool deck with lounging areas and umbrellas.',
            imageUrl: sampleImage,
            type: 'image',
          },
          {
            id: 28,
            title: 'Community Center',
            description: 'Multi-purpose community center for various activities.',
            imageUrl: sampleImage,
            type: 'image',
          },
          {
            id: 29,
            title: 'Outdoor Cinema',
            description: 'Open-air movie screening area for community nights.',
            imageUrl: sampleImage,
            type: 'image',
          },
          {
            id: 30,
            title: 'Recreation Zone',
            description: 'Versatile recreation area for various sports and activities.',
            imageUrl: sampleImage,
            type: 'image',
          },
        ];

        // Use houses data if available, otherwise use template
        const finalMedia = media.length > 0 
          ? [...media, ...templateItems.slice(0, 30 - media.length)]
          : templateItems;

        // Ensure we have exactly 30 items (10 sections × 3 items each)
        while (finalMedia.length < 30) {
          finalMedia.push({
            id: finalMedia.length + 1,
            title: `Community Feature ${finalMedia.length + 1}`,
            description: 'Beautiful community feature in Happy Homes.',
            imageUrl: sampleImage,
            type: 'image' as const,
          });
        }

        setMediaItems(finalMedia.slice(0, 30));
      } catch (err) {
        console.error('Error fetching data:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  // Fetch user profile when component mounts
  useEffect(() => {
    const token = getToken();
    if (token) {
      fetch('http://127.0.0.1:8000/api/profile/', {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((res) => {
          if (res.ok) {
            return res.json();
          }
          return null;
        })
        .then((data: User | null) => {
          if (data) {
            setUser(data);
          }
        })
        .catch(() => {
          // User not authenticated or error
          setUser(null);
        });
    } else {
      setUser(null);
    }
  }, []);

  // Fetch comments when a blog is selected - works for everyone (guests, users, admins)
  useEffect(() => {
    if (selectedBlog) {
      // Fetch comments immediately
      fetchComments(selectedBlog.id);
      
      // Poll for new comments every 3 seconds for real-time updates (works for everyone)
      const intervalId = setInterval(() => {
        if (selectedBlog) {
          fetchComments(selectedBlog.id);
        }
      }, 3000);
      
      return () => clearInterval(intervalId);
    } else {
      setComments([]);
    }
  }, [selectedBlog]);

  const fetchComments = async (blogId: number) => {
    setFetchingComments(true);
    try {
      const token = getToken();
      const headers: HeadersInit = { 'Content-Type': 'application/json' };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const response = await fetch(`http://127.0.0.1:8000/api/blog-comments/?post_id=${blogId}`, {
        method: 'GET',
        headers: headers,
      });

      if (response.ok) {
        const data = await response.json();
        // Map API response to Comment interface
        const mappedComments: Comment[] = data.map((comment: any) => ({
          id: comment.id,
          blog_id: comment.post,
          user: comment.username,
          user_id: comment.user_id || comment.user, // Include user_id for ownership check
          username: comment.username,
          content: comment.content,
          created_at: comment.created_at,
          is_admin: comment.is_admin,
        }));
        setComments(mappedComments);
      } else {
        console.error('Error fetching comments:', response.statusText);
        setComments([]);
      }
    } catch (err) {
      console.error('Error fetching comments:', err);
      setComments([]);
    } finally {
      setFetchingComments(false);
    }
  };

  const handleAddComment = async (e: FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() || !selectedBlog || !user) return;

    // Check if this is a real post from the database (allow if isRealPost is true or undefined)
    // If undefined, we'll try to post and let the backend validate
    if (selectedBlog.isRealPost === false) {
      alert('Comments are only available for posts from the database. Please create a post first in the admin panel.');
      return;
    }
    
    // If isRealPost is undefined, we'll attempt to comment and handle errors gracefully

    setCommentLoading(true);
    try {
      const token = getToken();
      if (!token) {
        alert('Please login to comment');
        setCommentLoading(false);
        return;
      }

      const response = await fetch('http://127.0.0.1:8000/api/blog-comments/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          post: selectedBlog.id,
          content: newComment.trim(),
        }),
      });

      if (response.ok) {
        const newCommentData = await response.json();
        // Map API response to Comment interface
        const comment: Comment = {
          id: newCommentData.id,
          blog_id: newCommentData.post,
          user: newCommentData.username,
          user_id: newCommentData.user_id || newCommentData.user,
          username: newCommentData.username,
          content: newCommentData.content,
          created_at: newCommentData.created_at,
          is_admin: newCommentData.is_admin,
        };
        
        // Add new comment to the top of the list immediately
        setComments([comment, ...comments]);
        setNewComment('');
        
        // Refresh comments from server to ensure consistency (real-time update)
        if (selectedBlog) {
          fetchComments(selectedBlog.id);
        }
      } else {
        // Try to get error message from response
        let errorMessage = 'Failed to add comment. Please try again.';
        try {
          const errorData = await response.json();
          if (errorData.detail) {
            errorMessage = errorData.detail;
          } else if (errorData.error) {
            errorMessage = errorData.error;
          } else if (typeof errorData === 'object') {
            // Handle validation errors
            const errors = Object.values(errorData).flat();
            errorMessage = errors.join(', ') || errorMessage;
          }
        } catch (parseError) {
          // If response is not JSON, use status text
          errorMessage = `Error ${response.status}: ${response.statusText}`;
        }
        console.error('Comment submission error:', errorMessage, response.status);
        alert(errorMessage);
      }
    } catch (err) {
      console.error('Error adding comment:', err);
      alert(`Failed to add comment: ${err instanceof Error ? err.message : 'Unknown error'}`);
    } finally {
      setCommentLoading(false);
    }
  };

  const handleDeleteComment = async (commentId: number) => {
    if (!user) return;
    
    // Confirm deletion
    if (!window.confirm('Are you sure you want to delete this comment?')) {
      return;
    }

    try {
      const token = getToken();
      if (!token) {
        alert('Please login to delete comments');
        return;
      }

      const response = await fetch(`http://127.0.0.1:8000/api/blog-comments/${commentId}/`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok || response.status === 204) {
        // Remove comment from list immediately
        setComments(comments.filter(c => c.id !== commentId));
        
        // Refresh comments from server to ensure consistency
        if (selectedBlog) {
          fetchComments(selectedBlog.id);
        }
      } else {
        const errorData = await response.json().catch(() => ({}));
        alert(errorData.detail || 'Failed to delete comment. Please try again.');
      }
    } catch (err) {
      console.error('Error deleting comment:', err);
      alert('Failed to delete comment. Please try again.');
    }
  };

  const handleLogin = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg('');

    try {
      const res = await fetch('http://127.0.0.1:8000/api/token/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      if (!res.ok) throw new Error('Invalid username or password');
      const data: { access: string } = await res.json();

      setToken(data.access);
      navigate('/home');
    } catch (err) {
      if (err instanceof Error) setErrorMsg(err.message);
      else setErrorMsg('An unknown error occurred');
    }
  };

  const handleInputChange =
    (setter: React.Dispatch<React.SetStateAction<string>>) =>
    (e: ChangeEvent<HTMLInputElement>) => {
      setter(e.target.value);
      if (errorMsg) setErrorMsg('');
    };

  return (
    <>
      <NavBar profile={null} />
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          backgroundImage: `url(${require('../images/bg4.png')})`,
          backgroundSize: 'cover',
          padding: '20px',
        }}
      >
        <div className="login-page">
{viewOnly ? (
  <div
  style={{
    backgroundColor: 'transparent',
    padding: '30px',
    borderRadius: '8px',
    textAlign: 'center',
    maxWidth: '1000px',
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: '30px',
  }}
  > 
    <div style={{ flex: 1, textAlign: 'left' }}>
      <p style={{fontSize: '1.1rem', textAlign:'left',color: 'black',marginBottom:'-20px', fontWeight:'bold'}}>Happy Homes Community</p>
      <h2 style={{ fontSize: '4rem', marginBottom: '10px', color: 'green', textAlign: 'left', fontWeight: 'bold' }}>
        Happy Homes: <br /> Where Life Connects.
      </h2>
      <p style={{ color: 'green', marginBottom: '20px' }}>  
      | Home is not a place… it’s a feeling. Welcome to the happiest one.
      </p>
<div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-start' }}>
  <button
    style={{
      flex: 1,              // each button takes equal space
      padding: '12px 24px',
      backgroundColor: '#4CAF50',
      color: 'white',
      border: 'none',
      borderRadius: '4px',
      cursor: 'pointer',
      fontSize: '16px',
    }}
    onClick={() => navigate('/contact')} // Navigate to /contact
  >
    <img style={{ filter: 'none' }} src={contactIcon} alt="contactIcon" className="icon" />Make An Inquiry
  </button>
  <button
    style={{
      flex: 1,              // same as above
      padding: '12px 24px',
      backgroundColor: '#4CAF50',
      color: 'white',
      border: 'none',
      borderRadius: '4px',
      cursor: 'pointer',
      fontSize: '16px',
    }}
    onClick={() => setViewOnly(false)}
  >
    Go to Login
  </button>
</div>
    </div>
    <div style={{ flex: 1 }}>
      <img
        src={require('../images/house123.png')} // your uploaded house image
        alt="House"
        style={{ width: '100%', borderRadius: '8px' }}
      />
    </div>
  </div>
          ) : (
            <div className="login-container">
              <div className="login-form">
                <img src={require('../images/logo.png')} className="logo" alt="Logo" />
                <form onSubmit={handleLogin}>
                  <div className="input-group" style={{ position: 'relative', marginBottom: '15px' }}>
                    <img
                      src={require('../images/user-icon.png')}
                      alt="User Icon"
                      style={{
                        position: 'absolute',
                        left: '12px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        width: '20px',
                        height: '20px',
                        opacity: 0.6,
                      }}
                    />
                    <input
                      type="text"
                      placeholder="Username"
                      value={username}
                      onChange={handleInputChange(setUsername)}
                      style={{
                        padding: '10px 12px 10px 45px',
                        fontSize: '16px',
                        width: '100%',
                        boxSizing: 'border-box',
                        border: '1px solid #dbdbdb',
                        borderRadius: '4px',
                        background: '#fafafa',
                      }}
                    />
                  </div>

                  <div className="input-group" style={{ position: 'relative', marginBottom: '15px' }}>
                    <img
                      src={require('../images/lock-icon.png')}
                      alt="Lock Icon"
                      style={{
                        position: 'absolute',
                        left: '12px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        width: '20px',
                        height: '20px',
                        opacity: 0.6,
                      }}
                    />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Password"
                      value={password}
                      onChange={handleInputChange(setPassword)}
                      style={{
                        padding: '10px 12px 10px 45px',
                        fontSize: '16px',
                        width: '100%',
                        boxSizing: 'border-box',
                        border: '1px solid #dbdbdb',
                        borderRadius: '4px',
                        background: '#fafafa',
                      }}
                    />
                  </div>

                  <p className="privacy-text">
                    "I have read, understood, and accept Happy Homes' Privacy Policy and consent to the collection and processing of my information by the company and its authorized parties."
                  </p>

                  {errorMsg && <div className="error-msg">{errorMsg}</div>}

                  <button type="submit">Login</button>
                  <button type="button" className="register-btn" onClick={() => navigate('/register')}>
                    Register
                  </button>
                </form>

                <div style={{ marginTop: '10px' }}>
                  <button
                    type="button"
                    onClick={() => setShowForgotPassword(true)}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#007BFF',
                      cursor: 'pointer',
                      textDecoration: 'none',
                      padding: 0,
                      fontSize: '14px',
                    }}
                  >
                    Forgot Password?
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      {/* Our Main Focus Section */}
<div
        className="section-container"
  style={{
          marginTop: '0',
          minHeight: 'auto',
  }}
>
        <p style={{ color: '#4CAF50', fontWeight: 'bold', marginBottom: '10px', textAlign: 'center' }}>Our Services</p>
        <h2 style={{ fontSize: '2.5rem', marginBottom: '40px', fontWeight: 'bold', textAlign: 'center' }}>Our Main Focus</h2>

  <div
    style={{
      display: 'flex',
      flexWrap: 'wrap',
      justifyContent: 'center',
      gap: '20px',
            width: '100%',
            maxWidth: '1200px',
    }}
  >
    {/* Buy a Home */}
    <div
      style={{
        background: 'white',
        padding: '30px',
        borderRadius: '8px',
        flex: '1 1 250px',
        maxWidth: '300px',
        textAlign: 'left',
        boxShadow: '0 4px 6px rgba(0,0,0,0.1)',
      }}
    >
      <img
        src={require('../images/service-1.png')}
        alt="Buy a Home"
        style={{
          width: '150px',
          margin: '0 auto 20px',
          display: 'block',
        }}
      />
      <h3 style={{ marginBottom: '10px' }}>Buy a home</h3>
      <p style={{ fontSize: '0.95rem', color: '#555' }}>
        With a total of 250 exclusive home slots in our community, we currently have 200 happy families who already call this home. Limited spaces are available—find the house that's waiting for you!
      </p>
    </div>

    {/* Rent a Home */}
    <div
      style={{
        background: 'white',
        padding: '30px',
        borderRadius: '8px',
        flex: '1 1 250px',
        maxWidth: '300px',
        textAlign: 'left',
        boxShadow: '0 4px 6px rgba(0,0,0,0.1)',
      }}
    >
      <img
        src={require('../images/service-2.png')}
        alt="Rent a Home"
        style={{
          width: '150px',
          margin: '0 auto 20px',
          display: 'block',
        }}
      />
      <h3 style={{ marginBottom: '10px' }}>Rent a home</h3>
      <p style={{ fontSize: '0.95rem', color: '#555' }}>
        Experience the thriving life alongside 200 established families already enjoying our 250 exclusive community slots. Limited rental opportunities are currently available.
      </p>
    </div>

    {/* Book Amenities */}
    <div
      style={{
        background: 'white',
        padding: '30px',
        borderRadius: '8px',
        flex: '1 1 250px',
        maxWidth: '300px',
        textAlign: 'left',
        boxShadow: '0 4px 6px rgba(0,0,0,0.1)',
      }}
    >
      <img
        src={require('../images/service-3.png')}
        alt="Book Amenities"
        style={{
          width: '150px',
          margin: '0 auto 20px',
          display: 'block',
        }}
      />
      <h3 style={{ marginBottom: '10px' }}>Book Amenities</h3>
      <p style={{ fontSize: '0.95rem', color: '#555' }}>
        Your next happy memory starts now. Our exclusive resident portal offers seamless, real-time access to reserve all available amenities. Secure your pool time, clubhouse for parties, or court space instantly.
      </p>
          </div>
        </div>
      </div>

      {/* Bulletin Board Section */}
      <div className="section-container">
        <p style={{ color: '#4CAF50', fontWeight: 'bold', marginBottom: '10px', textAlign: 'center' }}>Community</p>
        <h2 style={{ fontSize: '2.5rem', marginBottom: '40px', fontWeight: 'bold', textAlign: 'center' }}>Bulletin Board</h2>
        {loading ? (
          <p style={{ textAlign: 'center', color: '#666' }}>Loading...</p>
        ) : bulletinPosts.length > 0 ? (
          <div className="cards-grid">
            {bulletinPosts.map((post) => (
              <div key={post.id} className="card-item">
                <h3 style={{ marginBottom: '10px', fontSize: '1.3rem' }}>{post.title}</h3>
                <p style={{ fontSize: '0.95rem', color: '#555', lineHeight: '1.6' }}>
                  {post.body.length > 150 ? `${post.body.substring(0, 150)}...` : post.body}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <p style={{ textAlign: 'center', color: '#666' }}>No bulletin posts available at the moment.</p>
        )}
      </div>

      {/* News Section */}
      <div className="section-container">
        <p style={{ color: '#4CAF50', fontWeight: 'bold', marginBottom: '10px', textAlign: 'center' }}>Latest Updates</p>
        <h2 style={{ fontSize: '2.5rem', marginBottom: '40px', fontWeight: 'bold', textAlign: 'center' }}>News & Updates</h2>
        {loading ? (
          <p style={{ textAlign: 'center', color: '#666' }}>Loading...</p>
        ) : newsItems.length > 0 ? (
          <div className="cards-grid">
            {newsItems.map((news) => (
              <div key={news.id} className="card-item">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '10px' }}>
                  <h3 style={{ marginBottom: '10px', fontSize: '1.3rem', flex: 1 }}>{news.title}</h3>
                  <span style={{ fontSize: '0.85rem', color: '#888', whiteSpace: 'nowrap', marginLeft: '10px' }}>
                    {new Date(news.created_at).toLocaleDateString()}
                  </span>
                </div>
                <p style={{ fontSize: '0.95rem', color: '#555', lineHeight: '1.6' }}>
                  {news.content.length > 150 ? `${news.content.substring(0, 150)}...` : news.content}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <p style={{ textAlign: 'center', color: '#666' }}>No news available at the moment.</p>
        )}
      </div>

      {/* Enhanced Blogs & Stories Section with Animations */}
      <div className="section-container blogs-stories-container">
        <div className="section-header">
          <p className="section-label">Community Stories</p>
          <h2 className="section-title">Blogs & Stories</h2>
        </div>
        {loading ? (
          <div className="loading-spinner">
            <div className="spinner"></div>
            <p>Loading stories...</p>
          </div>
        ) : blogStories.length > 0 ? (
          <div className="blogs-grid">
            {blogStories.map((blog, index) => (
              <div
                key={`blog-${blog.id}`}
                className="blog-story-card"
                style={{ animationDelay: `${index * 0.2}s` }}
              >
                {/* Blog Image */}
                {blog.image && (
                  <div className="blog-image-wrapper">
                    <img
                      src={blog.image}
                      alt={blog.title}
                      className="blog-image"
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.display = 'none';
                      }}
                    />
                    <div className="blog-category-badge">{blog.category}</div>
                  </div>
                )}

                <div className="blog-card-body">
                  <div className="blog-card-header">
                    <div className="blog-author-info">
                      <div className="blog-author-avatar">
                        {blog.author.charAt(0).toUpperCase()}
                      </div>
                      <div className="blog-author-details">
                        <span className="blog-author-name">{blog.author}</span>
                        <span className="blog-date">
                          {new Date(blog.date).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </span>
                      </div>
                    </div>
                    <div className="blog-read-time">{blog.readTime}</div>
                  </div>

                  <h3 className="blog-title">{blog.title}</h3>
                  <p className="blog-content">
                    {blog.content.length > 180 ? `${blog.content.substring(0, 180)}...` : blog.content}
                  </p>

                  <div className="blog-footer">
<a
  href="#"
                      className="read-more-link"
                      onClick={(e) => {
                        e.preventDefault();
                        setSelectedBlog(blog);
                      }}
                    >
                      Read Full Story <span className="arrow">→</span>
                    </a>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <div className="empty-icon">📰</div>
            <p>No blog posts available at the moment.</p>
          </div>
        )}
      </div>

      {/* Media Gallery Section - Horizontal Scrollable with Navigation */}
      <div className="section-container media-gallery-container">
        <div className="section-header">
          <p className="section-label">Community Gallery</p>
          <h2 className="section-title">Pictures & Videos</h2>
        </div>
        {loading ? (
          <div className="loading-spinner">
            <div className="spinner"></div>
            <p>Loading gallery...</p>
          </div>
        ) : mediaItems.length > 0 ? (
          <>
            {/* Navigation Buttons */}
            <div className="gallery-navigation">
              {(() => {
                const itemsPerPage = 5;
                const totalPages = Math.ceil(mediaItems.length / itemsPerPage);
                return Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                  <button
                    key={pageNum}
                    className={`nav-button ${currentPage === pageNum ? 'active' : ''}`}
                  onClick={() => {
                    setCurrentPage(pageNum);
                  }}
                  >
                    {pageNum}
                  </button>
                ));
              })()}
            </div>

            {/* Horizontal Scrollable Gallery with Integrated Arrows */}
            <div className="media-gallery-wrapper">
              {/* Left Arrow - Inside Gallery */}
              <button
                className="gallery-arrow gallery-arrow-left"
                onClick={() => {
                  if (currentPage > 1) {
                    setCurrentPage(currentPage - 1);
                  }
                }}
                aria-label="Scroll left"
                disabled={currentPage === 1}
              >
                ←
              </button>

              {/* Gallery Container */}
              <div
                ref={mediaGalleryRef}
                className="media-gallery-horizontal"
              >
                {(() => {
                  const itemsPerPage = 5;
                  const startIndex = (currentPage - 1) * itemsPerPage;
                  const endIndex = startIndex + itemsPerPage;
                  const currentPageItems = mediaItems.slice(startIndex, endIndex);
                  
                  return currentPageItems.map((item, index) => (
                    <div
                      key={item.id}
                      className="media-card-horizontal"
                      style={{ animationDelay: `${index * 0.1}s` }}
                      onClick={() => setSelectedMedia(item)}
                    >
                    <div className="media-image-container">
                      {item.type === 'image' ? (
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          className="media-image"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = require('../images/house123.png');
                          }}
                        />
                      ) : (
                        <div className="media-video-placeholder">
                          <div className="play-icon">▶</div>
                        </div>
                      )}
                      <div className="media-overlay">
                        <div className="media-type-badge">
                          {item.type === 'image' ? '📷 Photo' : '🎥 Video'}
                        </div>
                      </div>
                    </div>
                    <div className="media-content">
                      <h3 className="media-title">{item.title}</h3>
                      <p className="media-description">{item.description}</p>
                      {item.date && (
                        <span className="media-date">
                          {new Date(item.date).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                  </div>
                  ));
                })()}
              </div>

              {/* Right Arrow - Inside Gallery */}
              <button
                className="gallery-arrow gallery-arrow-right"
                onClick={() => {
                  const itemsPerPage = 5;
                  const totalPages = Math.ceil(mediaItems.length / itemsPerPage);
                  if (currentPage < totalPages) {
                    setCurrentPage(currentPage + 1);
                  }
                }}
                aria-label="Scroll right"
                disabled={currentPage >= Math.ceil(mediaItems.length / 5)}
              >
                →
              </button>
            </div>

            {/* Section Indicator */}
            <div className="section-indicator">
              <span className="scroll-hint">
                Section <strong>{currentPage}</strong> of <strong>{Math.ceil(mediaItems.length / 5)}</strong>
              </span>
            </div>
          </>
        ) : (
          <div className="empty-state">
            <div className="empty-icon">🖼️</div>
            <p>No media available at the moment.</p>
          </div>
        )}
      </div>

      {/* Media Modal for Full View */}
      {selectedMedia && (
        <div
          className="media-modal"
          onClick={() => setSelectedMedia(null)}
        >
          <div className="media-modal-content" onClick={(e) => e.stopPropagation()}>
            <button
              className="media-modal-close"
              onClick={() => setSelectedMedia(null)}
            >
              ×
            </button>
            <div className="media-modal-image">
              {selectedMedia.type === 'image' ? (
                <img
                  src={selectedMedia.imageUrl}
                  alt={selectedMedia.title}
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = require('../images/house123.png');
                  }}
                />
              ) : (
                <div className="media-video-container">
                  <div className="play-icon-large">▶</div>
                </div>
              )}
            </div>
            <div className="media-modal-info">
              <h2>{selectedMedia.title}</h2>
              <p>{selectedMedia.description}</p>
              {selectedMedia.date && (
                <span className="media-date">
                  {new Date(selectedMedia.date).toLocaleDateString()}
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Blog Story Modal for Full View */}
      {selectedBlog && (
        <div
          className="blog-modal"
          onClick={() => setSelectedBlog(null)}
        >
          <div className="blog-modal-content" onClick={(e) => e.stopPropagation()}>
            <button
              className="blog-modal-close"
              onClick={() => setSelectedBlog(null)}
            >
              ×
            </button>
            {selectedBlog.image && (
              <div className="blog-modal-image">
                <img
                  src={selectedBlog.image}
                  alt={selectedBlog.title}
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = 'none';
                  }}
                />
                <div className="blog-modal-category-badge">{selectedBlog.category}</div>
              </div>
            )}
            <div className="blog-modal-body">
              <div className="blog-modal-header">
                <div className="blog-modal-author-info">
                  <div className="blog-modal-author-avatar">
                    {selectedBlog.author.charAt(0).toUpperCase()}
                  </div>
                  <div className="blog-modal-author-details">
                    <span className="blog-modal-author-name">{selectedBlog.author}</span>
                    <span className="blog-modal-date">
                      {new Date(selectedBlog.date).toLocaleDateString('en-US', {
                        month: 'long',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </span>
                  </div>
                </div>
                <div className="blog-modal-read-time">{selectedBlog.readTime}</div>
              </div>
              <h1 className="blog-modal-title">{selectedBlog.title}</h1>
              <div className="blog-modal-content-text">
                <p>{selectedBlog.content}</p>
              </div>

              {/* Comments Section */}
              <div className="blog-comments-section">
                <h3 className="comments-section-title">
                  Comments ({comments.length})
                </h3>

                {/* Comment form - only for authenticated users on real posts */}
                {user && selectedBlog && (selectedBlog.isRealPost === true || selectedBlog.isRealPost === undefined) && (
                  <form className="comment-form" onSubmit={handleAddComment}>
                    <div className="comment-input-wrapper">
                      <div className="comment-user-avatar">
                        {user.username.charAt(0).toUpperCase()}
                      </div>
                      <textarea
                        className="comment-input"
                        placeholder="Write a comment..."
                        value={newComment}
                        onChange={(e) => setNewComment(e.target.value)}
                        rows={3}
                        required
                      />
                    </div>
                    <div className="comment-form-actions">
                      <button
                        type="submit"
                        className="comment-submit-btn"
                        disabled={commentLoading || !newComment.trim()}
                      >
                        {commentLoading ? 'Posting...' : 'Post Comment'}
                      </button>
                    </div>
                  </form>
                )}
                
                {/* Message for dummy posts */}
                {user && selectedBlog && selectedBlog.isRealPost === false && (
                  <div className="comment-guest-message">
                    <p>
                      Comments are only available for posts from the database. Please create a post in the admin panel to enable comments.
                    </p>
                  </div>
                )}

                {/* Message for guests */}
                {!user && (
                  <div className="comment-guest-message">
                    <p>
                      Please <a href="#" onClick={(e) => { e.preventDefault(); navigate('/login'); }}>login</a> to leave a comment.
                    </p>
                  </div>
                )}

                {/* Comments List */}
                <div className="comments-list">
                  {fetchingComments ? (
                    <div className="comments-loading">Loading comments...</div>
                  ) : comments.length > 0 ? (
                    comments.map((comment) => {
                      // Check if current user can delete this comment (owner or admin)
                      const canDelete = user && (user.is_staff || (comment.user_id && user.id === comment.user_id));
                      
                      return (
                        <div key={comment.id} className="comment-item">
                          <div className="comment-header">
                            <div className="comment-author-info">
                              <div className={`comment-author-avatar ${comment.is_admin ? 'admin' : ''}`}>
                                {comment.username.charAt(0).toUpperCase()}
                              </div>
                              <div className="comment-author-details">
                                <span className="comment-author-name">
                                  {comment.username}
                                  {comment.is_admin && (
                                    <span className="admin-badge">Admin</span>
                                  )}
                                </span>
                                <span className="comment-date">
                                  {new Date(comment.created_at).toLocaleDateString('en-US', {
                                    month: 'short',
                                    day: 'numeric',
                                    year: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                              </div>
                            </div>
                            {/* Delete button for admins and comment owners */}
                            {canDelete && (
                              <button
                                className="comment-delete-btn"
                                onClick={() => handleDeleteComment(comment.id)}
                                title={user.is_staff ? "Delete comment (Admin)" : "Delete your comment"}
                              >
                                ×
                              </button>
                            )}
                          </div>
                          <div className="comment-content">{comment.content}</div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="comments-empty">
                      No comments yet. {user ? 'Be the first to comment!' : 'Login to leave a comment.'}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Alerts Section */}
      {alerts.length > 0 && (
        <div className="section-container alerts-section">
          <p style={{ color: '#4CAF50', fontWeight: 'bold', marginBottom: '10px', textAlign: 'center' }}>Important</p>
          <h2 style={{ fontSize: '2.5rem', marginBottom: '40px', fontWeight: 'bold', textAlign: 'center' }}>Community Alerts</h2>
          <div className="alerts-grid">
            {alerts.map((alert) => (
              <div
                key={alert.id}
                className={`alert-card alert-${alert.severity}`}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '10px' }}>
                  <h3 style={{ marginBottom: '10px', fontSize: '1.2rem' }}>{alert.title}</h3>
                  <span
  style={{
                      padding: '4px 8px',
                      borderRadius: '4px',
                      fontSize: '0.75rem',
    fontWeight: 'bold',
                      textTransform: 'uppercase',
                      backgroundColor:
                        alert.severity === 'critical'
                          ? '#f44336'
                          : alert.severity === 'warning'
                          ? '#ff9800'
                          : '#2196F3',
                      color: 'white',
                    }}
>
                    {alert.severity}
                  </span>
    </div>
                <p style={{ fontSize: '0.95rem', color: '#555', lineHeight: '1.6' }}>{alert.message}</p>
                <span style={{ fontSize: '0.85rem', color: '#888', marginTop: '10px', display: 'block' }}>
                  {new Date(alert.created_at).toLocaleDateString()}
                </span>
  </div>
            ))}
</div>
        </div>
      )}

      {showForgotPassword && <ForgotPassword onClose={() => setShowForgotPassword(false)} />}
      <Footer />
    </>
  );
};

export default LoginPage;





// import React, { useState, ChangeEvent, FormEvent } from 'react';
// import './LoginPage.css';
// import { useNavigate } from 'react-router-dom';
// import { setToken } from '../utils/auth';
// import NavBar from './NavBar';
// import Footer from './Footer';
// import { FaEye, FaEyeSlash } from "react-icons/fa";
// import ReCAPTCHA from 'react-google-recaptcha';

// interface LoginPageProps {}

// const LoginPage: React.FC<LoginPageProps> = () => {
//   const [username, setUsername] = useState<string>('');
//   const [password, setPassword] = useState<string>('');
//   const [errorMsg, setErrorMsg] = useState<string>('');
//   const [showPassword, setShowPassword] = useState(false);
//   const [recaptchaValue, setRecaptchaValue] = useState<string | null>(null);
//   const navigate = useNavigate();

//   const handleLogin = async (e: FormEvent<HTMLFormElement>) => {
//     e.preventDefault();
//     setErrorMsg('');

//     if (!recaptchaValue) {
//       setErrorMsg('Please complete the reCAPTCHA.');
//       return;
//     }

//     try {
//       const res = await fetch('http://127.0.0.1:8000/api/token/', {
//         method: 'POST',
//         headers: { 'Content-Type': 'application/json' },
//         body: JSON.stringify({ username, password, recaptcha: recaptchaValue }),
//       });

//       if (!res.ok) throw new Error('Invalid username or password');
//       const data: { access: string } = await res.json();

//       setToken(data.access);
//       navigate('/home');
//     } catch (err) {
//       if (err instanceof Error) {
//         setErrorMsg(err.message);
//       } else {
//         setErrorMsg('An unknown error occurred');
//       }
//     }
//   };

//   const handleInputChange =
//     (setter: React.Dispatch<React.SetStateAction<string>>) =>
//     (e: ChangeEvent<HTMLInputElement>) => {
//       setter(e.target.value);
//       if (errorMsg) setErrorMsg('');
//     };

//   const handleRecaptchaChange = (value: string | null) => {
//     setRecaptchaValue(value);
//   };

//   return (
//     <>
//       <NavBar profile={null} />
//             <div
//         style={{
//           minHeight: "100vh",
//           display: "flex",
//           justifyContent: "center",
//           alignItems: "center",
//           backgroundImage: `url(${require('../images/bg4.png')})`,
//           backgroundSize: "cover",
//           // background: "linear-gradient(135deg, #000000, #2e6f40)",
//           padding: "20px",
//         }}
//       >

//       <div className="login-page">
//         <div className="login-container">
//           {/* Left image/branding */}
//           <div className="login-image">
//             {/* Happy Homes */}
//           </div>

//           {/* Right login form */}
//           <div className="login-form">
//             <img
//               src={require('../images/logo.png')}
//               className="logo"
//               alt="Logo"
//             />
//             <form onSubmit={handleLogin}>
//               <input
//                 type="text"
//                 placeholder="Username"
//                 value={username}
//                 onChange={handleInputChange(setUsername)}
//               />

//               <div className="input-wrapper">
//                 <input
//                   type={showPassword ? "text" : "password"}
//                   placeholder="Password"
//                   value={password}
//                   onChange={handleInputChange(setPassword)}
//                   className="password-input"
//                 />
//                 <span
//                   className="toggle-password-icon"
//                   onClick={() => setShowPassword(!showPassword)}
//                 >
//                   {showPassword ? <FaEyeSlash /> : <FaEye />}
//                 </span>
//               </div>

//               <div className="recaptcha-container">
//                 <ReCAPTCHA
//                   sitekey="6Lc7-awrAAAAAEUEFyyYa_DQWKg9RUF-PEmuYwfD"
//                   onChange={handleRecaptchaChange}
//                 />
//               </div>

//               <p className="privacy-text">
//                 "I have read, understood, and accept Happy Homes' Privacy Policy and consent to the collection and processing of my information by the company and its authorized parties."
//               </p>

//               {errorMsg && <div className="error-msg">{errorMsg}</div>}

//               <button type="submit">Login</button>
//               <button
//                 type="button"
//                 className="register-btn"
//                 onClick={() => navigate('/register')}
//               >
//                 Register
//               </button>
//             </form>
//           </div>
//         </div>
//       </div>
//       </div>

//       <Footer />
//     </>
//   );
// };

// export default LoginPage;




// import React, { useState, ChangeEvent, FormEvent } from 'react';
// import './LoginPage.css';
// import { useNavigate } from 'react-router-dom';
// import { setToken } from '../utils/auth';
// import NavBar from './NavBar';
// import './NavBar.css';
// import { FaEye, FaEyeSlash } from "react-icons/fa";
// import Footer from './Footer';

// // Import the reCAPTCHA component
// import ReCAPTCHA from 'react-google-recaptcha';

// interface LoginPageProps {}

// const LoginPage: React.FC<LoginPageProps> = () => {
//   const [showLoginForm, setShowLoginForm] = useState(false);
//   const [username, setUsername] = useState<string>('');
//   const [password, setPassword] = useState<string>('');
//   const [errorMsg, setErrorMsg] = useState<string>('');
//   const [showPassword, setShowPassword] = useState(false);
//   const [recaptchaValue, setRecaptchaValue] = useState<string | null>(null); // State for reCAPTCHA
//   const navigate = useNavigate();

//   const handleLogin = async (e: FormEvent<HTMLFormElement>) => {
//     e.preventDefault();
//     setErrorMsg('');

//     // Check if reCAPTCHA was solved
//     if (!recaptchaValue) {
//       setErrorMsg('Please complete the reCAPTCHA.');
//       return;
//     }

//     try {
//       const res = await fetch('http://127.0.0.1:8000/api/token/', {
//         method: 'POST',
//         headers: { 'Content-Type': 'application/json' },
//         body: JSON.stringify({ username, password, recaptcha: recaptchaValue }),
//       });

//       if (!res.ok) throw new Error('Invalid username or password');
//       const data: { access: string } = await res.json();

//       setToken(data.access);
//       navigate('/home');
//     } catch (err) {
//       if (err instanceof Error) {
//         setErrorMsg(err.message);
//       } else {
//         setErrorMsg('An unknown error occurred');
//       }
//     }
//   };

//   const handleInputChange =
//     (setter: React.Dispatch<React.SetStateAction<string>>) =>
//     (e: ChangeEvent<HTMLInputElement>) => {
//       setter(e.target.value);
//       if (errorMsg) setErrorMsg('');
//     };

//   // Function to handle reCAPTCHA verification
//   const handleRecaptchaChange = (value: string | null) => {
//     setRecaptchaValue(value);
//   };

//   return (
    
//     <>
//       <NavBar profile={null} />
//     <div style={{
//       minHeight: "100vh",
//       display: "flex",
//       flexDirection: "column",
//       justifyContent: "center",
//     }}>
//       <div className={`login-container ${showLoginForm ? 'show-login' : 'hide-login'}`}>
//         <aside className="login-sidebar">
//           <div className="hamburger" onClick={() => setShowLoginForm(!showLoginForm)}>
//             <div className="bar"></div>
//             <div className="bar"></div>
//             <div className="bar"></div>
//           </div>
// <div
//   style={{
//     display: "grid",
//     gridTemplateColumns: "1fr 1fr ",
//     marginLeft:"-10px",
//     alignItems: "center",
//     marginTop: "20px",
//   }}
// >
//   {/* Left column: logo + text */}
//   <div style={{ textAlign: "center" }}>
//     <img
//       src={require("../images/logo.png")}
//       alt="Happy Homes Logo"
//       style={{
//         width: "250px",
//         height: "auto",
//         marginBottom: "15px",
//         marginLeft:"-750px",
       
//       }}
//     />
//     {/* <h1 style={{ fontSize: "28px", margin: "10px 0" }}>Happy Homes</h1>
//     <p style={{ fontSize: "16px", color: "#ccc" }}>Subdivision Imus, Cavite</p> */}
//   </div>

//   {/* Right column: Map */}
//   <div
//     // className="map-container"
//     // style={{
//     //   backgroundColor: "#2b2b2b",
//     //   borderRadius: "10px",
//     //   padding: "5px",
//     // }}
//   >
//     {/* <iframe
//       src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d1699!2d120.9444513!3d14.4077212!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3397d3acc860116d%3A0xd1c6dd43386abbdd!2sHappy%20Homes%20Subdivision%2C%20Imus%2C%20Cavite!5e0!3m2!1sen!2sph!4v1693140000000!5m2!1sen!2sph"
//       width="600"
//       height="600"
//       style={{ border: 0, borderRadius: "10px" }}
//       allowFullScreen
//       loading="lazy"
//       referrerPolicy="no-referrer-when-downgrade"
//       title="Happy Homes Satellite Map"
//     ></iframe> */}

    
//   </div>
// {/* <div style={{ textAlign: "center", color: "#fff" }}>
//   <h2 style={{ fontSize: "20px", marginBottom: "10px" }}>Contact Us</h2>
//   <p>📞 (02) 123-4567</p>
//   <p>📧 info@happyhomes.com</p>
// </div> */}
// </div>

//         </aside>

//         <main className={`login-main ${showLoginForm ? 'slide-in' : 'slide-out'}`}>
//           <div className="login-box">
//             <img
//               src={require('../images/logo.png')}
//               alt="Logo"
//               className="login-logo-img"
//               style={{
//                 width: 'auto',
//                 height: '90px',
//                 objectFit: 'cover',
//                 margin: '0 auto 16px',
//                 display: 'block',
//                 maxWidth: '100%',
//                 paddingBottom: '10px',
//               }}
//             />
//             {/* <h1 style={{ textAlign: 'center', fontSize: '25px', color: '#2e7d32' }}>Login</h1> */}

//             <form onSubmit={handleLogin}>
//               <input
//                 type="text"
//                 placeholder="Username"
//                 value={username}
//                 onChange={handleInputChange(setUsername)}
//                 required
//                 className="w-full p-3 border border-gray-300 rounded-md mb-4 focus:outline-none focus:ring-2 focus:ring-blue-500"
//               />

//               <div className="input-wrapper">
//                 <input
//                   type={showPassword ? "text" : "password"}
//                   placeholder="Password"
//                   value={password}
//                   onChange={handleInputChange(setPassword)}
//                   required
//                   className="input-field password-input"
//                 />
//                 <span
//                   onClick={() => setShowPassword(!showPassword)} // Toggling the password visibility
//                   className="toggle-password-icon"
//                 >
//                   {showPassword ? <FaEyeSlash /> : <FaEye />}
//                 </span>
//               </div>

//               {/* Google reCAPTCHA */}
//               <div className="recaptcha-container">
//                 <ReCAPTCHA
//                   sitekey="6Lc7-awrAAAAAEUEFyyYa_DQWKg9RUF-PEmuYwfD" // Your site key
//                   onChange={handleRecaptchaChange}
//                 />

//               </div>
//               <p style={{ textAlign: 'center', fontSize: '12px', color: '#666', paddingBottom: '15px' }}>
//                 "I have read, understood, and accept Happy Homes' Privacy Policy and consent to the collection and processing of my information by the company and its authorized parties."
//               </p>
//               <button
//                 type="submit"
//                 className="w-full p-3 bg-blue-500 text-white rounded-md hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 mb-4"
//               >
//                 Login
//               </button>

//               <button
//                 type="button"
//                 className="w-full p-3 bg-gray-300 text-gray-700 rounded-md hover:bg-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-500"
//                 onClick={() => navigate('/register')}
//               >
//                 Register
//               </button>

//               {errorMsg && <div className="text-red-600 mt-2 text-sm">{errorMsg}</div>}
//             </form>
//           </div>
//         </main>
//       </div>
//       </div>

//       <Footer />
//     </>

    
//   );
// };

// export default LoginPage;

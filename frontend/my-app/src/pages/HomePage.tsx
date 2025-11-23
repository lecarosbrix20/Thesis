import React, { useEffect, useState, useRef, FormEvent } from 'react';
import { getToken, logout } from '../utils/auth';
import { useNavigate } from 'react-router-dom';
import NavBar from './NavBar';
import Footer from './Footer';
import newsAlertIcon from '../images/newsalert.png';
import logOut from '../images/logout1.png'; 
import './HomePage.css';

interface User {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  email: string;
  is_staff: boolean;
  profile?: {
    contact_number?: string;
    profile_image?: string;
  };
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

type CombinedItem = {
  id: number;
  type: 'news' | 'alert';
  title: string;
  message: string;
  category: string;
  urgent: boolean;
  timestamp: string;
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

interface MediaItem {
  id: number;
  title: string;
  description: string;
  imageUrl: string;
  type: 'image' | 'video';
  date?: string;
}

const HomePage: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [combinedItems, setCombinedItems] = useState<CombinedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  
  // State for Bulletin Board, News, Blogs, Media, and Alerts
  const [bulletinPosts, setBulletinPosts] = useState<Post[]>([]);
  const [newsItems, setNewsItems] = useState<NewsItem[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [mediaItems, setMediaItems] = useState<MediaItem[]>([]);
  const [blogStories, setBlogStories] = useState<BlogStory[]>([]);
  const [sectionLoading, setSectionLoading] = useState(false);
  const [selectedMedia, setSelectedMedia] = useState<MediaItem | null>(null);
  const [selectedBlog, setSelectedBlog] = useState<BlogStory | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const mediaGalleryRef = useRef<HTMLDivElement>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [commentLoading, setCommentLoading] = useState(false);
  const [fetchingComments, setFetchingComments] = useState(false);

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

  useEffect(() => {
    const token = getToken();
    if (!token) {
      navigate('/login');
      return;
    }

    // Fetch profile
    fetch('http://127.0.0.1:8000/api/profile/', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => {
        if (!res.ok) throw new Error('Unauthorized');
        return res.json();
      })
      .then((data: User) => setUser(data))
      .catch(() => {
        logout();
        navigate('/login');
      });
  }, [navigate]);

  useEffect(() => {
    const token = getToken();
    if (!token) return;

    async function fetchNewsAlerts() {
      try {
        const [newsRes, alertsRes] = await Promise.all([
          fetch('http://127.0.0.1:8000/api/news/', {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch('http://127.0.0.1:8000/api/alerts/', {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);

        if (!newsRes.ok || !alertsRes.ok) throw new Error('Failed to fetch');

        const newsData: NewsItem[] = await newsRes.json();
        const alertsData: AlertItem[] = await alertsRes.json();

        const combined: CombinedItem[] = [
          ...newsData.map((n) => ({
            id: n.id,
            type: 'news' as const,
            title: n.title,
            message: n.content,
            category: 'Community',
            urgent: false,
            timestamp: n.created_at,
          })),
          ...alertsData.map((a) => ({
            id: a.id,
            type: 'alert' as const,
            title: a.title,
            message: a.message,
            category: a.severity,
            urgent: a.severity === 'critical',
            timestamp: a.created_at,
          })),
        ];

        // Sort: urgent first, then by timestamp
        combined.sort((a, b) => {
          if (a.urgent && !b.urgent) return -1;
          if (!a.urgent && b.urgent) return 1;
          return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
        });

        setCombinedItems(combined);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }

    fetchNewsAlerts();
  }, []);

  // Fetch Bulletin Board, News, Alerts, Media, and Blogs
  useEffect(() => {
    const fetchData = async () => {
      setSectionLoading(true);
      try {
        const token = getToken();
        const headers: HeadersInit = { 'Content-Type': 'application/json' };
        if (token) {
          headers['Authorization'] = `Bearer ${token}`;
        }

        // Fetch bulletin board posts
        const postsRes = await fetch('http://127.0.0.1:8000/api/posts/', { headers });
        let postsData: Post[] = [];
        if (postsRes.ok) {
          postsData = await postsRes.json();
          console.log('Fetched posts from API:', postsData);
        } else {
          console.error('Failed to fetch posts:', postsRes.status, postsRes.statusText);
        }

        // Fetch news
        const newsRes = await fetch('http://127.0.0.1:8000/api/news/', { headers });
        const newsData: NewsItem[] = newsRes.ok ? await newsRes.json() : [];

        // Fetch alerts
        const alertsRes = await fetch('http://127.0.0.1:8000/api/alerts/', { headers });
        const alertsData: AlertItem[] = alertsRes.ok ? await alertsRes.json() : [];

        // Fetch houses with images for media gallery
        const housesRes = await fetch('http://127.0.0.1:8000/api/guest/houses/');
        const housesData = housesRes.ok ? await housesRes.json() : [];

        setBulletinPosts(postsData.slice(0, 3));
        setNewsItems(newsData.filter(item => item.is_published !== false).slice(0, 3));
        setAlerts(alertsData.filter(item => item.is_active !== false).slice(0, 3));

        // Create dummy blog stories
        const dummyBlogs: BlogStory[] = [
          {
            id: 1,
            title: 'Building a Stronger Community: Our Journey Together',
            content: 'At Happy Homes, we believe that a house becomes a home when neighbors become friends. Over the past year, we\'ve witnessed incredible community spirit through our various events, from summer barbecues to holiday celebrations.',
            author: 'Maria Santos',
            date: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
            category: 'Community',
            readTime: '5 min read',
            image: require('../images/house123.png'),
          },
          {
            id: 2,
            title: 'Sustainable Living: Green Initiatives in Our Community',
            content: 'Happy Homes is committed to environmental sustainability and green living. We\'ve recently implemented several eco-friendly initiatives including solar panel installations, community gardens, and recycling programs.',
            author: 'John Martinez',
            date: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
            category: 'Sustainability',
            readTime: '7 min read',
            image: require('../images/house123.png'),
          },
          {
            id: 3,
            title: 'Safety First: Security Updates and Neighborhood Watch',
            content: 'Your safety and security are our top priorities at Happy Homes. We\'re excited to announce the launch of our enhanced security system and the formation of a neighborhood watch program.',
            author: 'Sarah Johnson',
            date: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
            category: 'Safety',
            readTime: '6 min read',
            image: require('../images/house123.png'),
          },
        ];

        if (postsData.length > 0) {
          console.log('Using real posts from database:', postsData.length);
          const convertedBlogs: BlogStory[] = postsData.slice(0, 3).map((post) => ({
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
          console.warn('No posts found in database, using dummy blogs');
          // Mark dummy blogs as not real posts
          const dummyBlogsWithFlag = dummyBlogs.map(blog => ({ ...blog, isRealPost: false }));
          setBlogStories(dummyBlogsWithFlag);
        }

        // Create media items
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

        const sampleImage = require('../images/house123.png');
        const templateItems: MediaItem[] = Array.from({ length: 30 }, (_, i) => ({
          id: i + 1,
          title: `Community Feature ${i + 1}`,
          description: 'Beautiful community feature in Happy Homes.',
          imageUrl: sampleImage,
          type: 'image' as const,
        }));

        const finalMedia = media.length > 0 
          ? [...media, ...templateItems.slice(0, 30 - media.length)]
          : templateItems;

        setMediaItems(finalMedia.slice(0, 30));
      } catch (err) {
        console.error('Error fetching data:', err);
      } finally {
        setSectionLoading(false);
      }
    };

    fetchData();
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

      const requestBody = {
        post: selectedBlog.id,
        content: newComment.trim(),
      };

      console.log('Submitting comment:', requestBody);

      const response = await fetch('http://127.0.0.1:8000/api/blog-comments/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify(requestBody),
      });

      console.log('Response status:', response.status, response.statusText);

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

  if (!user) return <p className="loading">Loading...</p>;

  return (
    <div className="homepage-container">
      <NavBar />

      <div className="homepage-body">
        {/* Welcome Section */}
        <div className="welcome-section">
          <h1 className="welcome-greeting">
            Welcome back, <span className="user-name">{`${user.first_name} ${user.last_name}`.trim() || user.username}</span>
          </h1>
          <p className="welcome-tagline">Explore our services and stay updated with the latest news</p>
        </div>

        {/* Welcome Message Section */}
        <div className="welcome-message-section">
          <div className="welcome-message-header">
            <h2 className="welcome-message-heading">About <strong>Happy Homes</strong></h2>
            <div className="welcome-divider"></div>
          </div>
          <div className="welcome-message-content">
            <div className="welcome-intro">
              <p className="welcome-lead">
                Your trusted partner in finding the perfect home! Whether you're searching for a cozy apartment, a spacious family house, or a modern condo, we are here to guide you every step of the way.
              </p>
            </div>
            <div className="welcome-body">
              <p>
                Our goal is to make your home-finding journey simple, joyful, and stress-free. Explore our carefully curated listings, connect with trusted sellers, and discover homes that match your lifestyle, preferences, and dreams.
              </p>
              <p>
                At <strong>Happy Homes</strong>, we don't just help you find a house — we help you create a place where happiness lives. We believe that a home is more than just walls and a roof; it's a sanctuary where memories are made, families grow, and life's special moments unfold.
              </p>
              <p className="welcome-cta">
                Join our community of happy homeowners and start your journey toward a brighter, more comfortable future today!
              </p>
            </div>
          </div>
        </div>

        {/* Advertisement Banner 1 */}
        <div className="advertisement-banner" onClick={() => navigate('/house-sales')}>
          <div className="ad-content">
            <div className="ad-text">
              <h3 className="ad-title">Find Your Dream Home Today!</h3>
              <p className="ad-description">Browse our exclusive listings and discover the perfect home for you and your family</p>
            </div>
            <button className="ad-button">Explore Now →</button>
          </div>
        </div>

        {/* News & Alerts Section - First Priority */}
        <div className="news-main-section">
          <div className="section-header-modern">
            <span className="section-label">Stay Informed</span>
            <h2 className="section-heading">News & Alerts</h2>
            <button 
              className="view-all-news-btn"
              onClick={() => navigate('/news')}
            >
              View All →
            </button>
          </div>
          <div className="news-grid-container">
            {loading ? (
              <div className="news-empty">Loading updates...</div>
            ) : combinedItems.length === 0 ? (
              <div className="news-empty">No updates available</div>
            ) : (
              combinedItems.slice(0, 4).map((item) => (
                <div 
                  key={item.id} 
                  className="news-item-clickable"
                  onClick={() => navigate('/news')}
                >
                  {item.urgent && <span className="urgent-indicator">!</span>}
                  <div className="news-item-content">
                    <div className="news-meta">
                      <span className="news-type-tag">{item.type === 'news' ? 'News' : 'Alert'}</span>
                      <span className="news-date">{new Date(item.timestamp).toLocaleDateString()}</span>
                    </div>
                    <h4 className="news-item-title">{item.title}</h4>
                    <p className="news-item-text">{item.message.length > 100 ? `${item.message.substring(0, 100)}...` : item.message}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Services Section - Second Priority */}
        <div className="services-main-section">
          <div className="section-header-modern">
            <span className="section-label">What We Offer</span>
            <h2 className="section-heading">Our Services</h2>
          </div>
          <div className="services-grid-modern">
            <div 
              className="service-item service-clickable"
              onClick={() => navigate('/house-sales')}
            >
              <div className="service-image-box">
                <img src={require('../images/service-1.png')} alt="Buy a Home" />
              </div>
              <div className="service-content">
                <h3>Buy a Home</h3>
                <p>Find your dream home today among our exclusive listings.</p>
                <span className="service-link">Explore Homes →</span>
              </div>
            </div>
            <div 
              className="service-item service-clickable"
              onClick={() => navigate('/house-sales')}
            >
              <div className="service-image-box">
                <img src={require('../images/service-2.png')} alt="Rent a Home" />
              </div>
              <div className="service-content">
                <h3>Rent a Home</h3>
                <p>Rent homes with ease and enjoy a thriving community life.</p>
                <span className="service-link">Browse Rentals →</span>
              </div>
            </div>
            <div 
              className="service-item service-clickable"
              onClick={() => navigate('/calendar')}
            >
              <div className="service-image-box">
                <img src={require('../images/service-3.png')} alt="Book Amenities" />
              </div>
              <div className="service-content">
                <h3>Book Amenities</h3>
                <p>Reserve amenities like pool and courts instantly.</p>
                <span className="service-link">Book Now →</span>
              </div>
            </div>
          </div>
        </div>

        {/* Advertisement Banner 2 */}
        <div className="advertisement-banner ad-banner-2" onClick={() => navigate('/calendar')}>
          <div className="ad-content">
            <div className="ad-text">
              <h3 className="ad-title">Book Community Amenities</h3>
              <p className="ad-description">Reserve function halls, pools, and sports facilities for your events</p>
            </div>
            <button className="ad-button">Book Now →</button>
          </div>
        </div>

        {/* Bulletin Board Section */}
        <div className="section-container">
          <p style={{ color: '#4CAF50', fontWeight: 'bold', marginBottom: '10px', textAlign: 'center' }}>Community</p>
          <h2 style={{ fontSize: '2.5rem', marginBottom: '40px', fontWeight: 'bold', textAlign: 'center' }}>Bulletin Board</h2>
          {sectionLoading ? (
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

        {/* News & Updates Section */}
        <div className="section-container">
          <p style={{ color: '#4CAF50', fontWeight: 'bold', marginBottom: '10px', textAlign: 'center' }}>Latest Updates</p>
          <h2 style={{ fontSize: '2.5rem', marginBottom: '40px', fontWeight: 'bold', textAlign: 'center' }}>News & Updates</h2>
          {sectionLoading ? (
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

        {/* Blogs & Stories Section */}
        <div className="section-container blogs-stories-container">
          <div className="section-header">
            <p className="section-label">Community Stories</p>
            <h2 className="section-title">Blogs & Stories</h2>
          </div>
          {sectionLoading ? (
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

        {/* Media Gallery Section */}
        <div className="section-container media-gallery-container">
          <div className="section-header">
            <p className="section-label">Community Gallery</p>
            <h2 className="section-title">Pictures & Videos</h2>
          </div>
          {sectionLoading ? (
            <div className="loading-spinner">
              <div className="spinner"></div>
              <p>Loading gallery...</p>
            </div>
          ) : mediaItems.length > 0 ? (
            <>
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
              <div className="media-gallery-wrapper">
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

        {/* Community Alerts Section */}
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

        {/* Media Modal */}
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

        {/* Blog Modal */}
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
      </div>

      <Footer />
    </div>
  );
};

export default HomePage;

// Route table. Static paths (/login, /posts/...) win over /:username, so usernames can't shadow them.
import { createBrowserRouter } from 'react-router';
import Layout from './components/Layout.jsx';
import HomePage from './features/posts/HomePage.jsx';
import LoginPage from './features/auth/LoginPage.jsx';
import RegisterPage from './features/auth/RegisterPage.jsx';
import PostPage from './features/posts/PostPage.jsx';
import ProfilePage from './features/profile/ProfilePage.jsx';
import FollowListPage from './features/profile/FollowListPage.jsx';
import BookmarksPage from './features/posts/BookmarksPage.jsx';
import InboxPage from './features/messages/InboxPage.jsx';
import NewConversationPage from './features/messages/NewConversationPage.jsx';
import ConversationPage from './features/messages/ConversationPage.jsx';
import NotificationsPage from './features/notifications/NotificationsPage.jsx';

export const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
      { path: '/posts/:postId', element: <PostPage /> },
      { path: '/notifications', element: <NotificationsPage /> },
      { path: '/bookmarks', element: <BookmarksPage /> },
      { path: '/messages', element: <InboxPage /> },
      { path: '/messages/new', element: <NewConversationPage /> },
      { path: '/messages/:conversationId', element: <ConversationPage /> },
      { path: '/:username', element: <ProfilePage /> },
      { path: '/:username/likes', element: <ProfilePage tab="likes" /> },
      { path: '/:username/followers', element: <FollowListPage list="followers" /> },
      { path: '/:username/following', element: <FollowListPage list="following" /> },
    ],
  },
]);

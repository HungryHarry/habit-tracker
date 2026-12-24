import { useQuery } from '@tanstack/react-query'
import { Navigate, Route, Routes } from 'react-router'
import { GuestOnly, RequireAuth } from './auth/RequireAuth'
import { FriendDayPage } from './friends/FriendDayPage'
import { FriendsPage } from './friends/FriendsPage'
import { getHealth } from './lib/api'
import { AppShell } from './layout/AppShell'
import { LoginPage } from './pages/LoginPage'
import { AccountPage } from './account/AccountPage'
import { HabitsPage } from './habits/HabitsPage'
import { InvitePage } from './invites/InvitePage'
import { NotificationsPage } from './notifications/NotificationsPage'
import { usePushNavigation } from './notifications/use-push-navigation'
import { PastDayPage } from './history/PastDayPage'
import { StatsPage } from './stats/StatsPage'
import { RegisterPage } from './pages/RegisterPage'
import { TodayPage } from './today/TodayPage'

function App() {
  // Wakes the free-tier backend as early as possible (ADR-5)
  useQuery({ queryKey: ['health'], queryFn: getHealth, retry: 2, staleTime: Infinity })
  usePushNavigation()

  return (
    <Routes>
      <Route path="/login" element={<GuestOnly><LoginPage /></GuestOnly>} />
      <Route path="/register" element={<GuestOnly><RegisterPage /></GuestOnly>} />
      <Route element={<RequireAuth><AppShell /></RequireAuth>}>
        <Route path="/" element={<TodayPage />} />
        <Route path="/day/:date" element={<PastDayPage />} />
        <Route path="/friends" element={<FriendsPage />} />
        <Route path="/friends/:username" element={<FriendDayPage />} />
        <Route path="/stats" element={<StatsPage />} />
        <Route path="/account" element={<AccountPage />} />
        <Route path="/account/habits" element={<HabitsPage />} />
        <Route path="/account/notifications" element={<NotificationsPage />} />
        <Route path="/account/invite" element={<InvitePage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App

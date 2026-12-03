import { ReactNode, useState, useEffect } from "react";
import Navbar from "./Navbar";
import Footer from "./Footer";
import ProfileCompletionModal from "@/components/modals/ProfileCompletionModal";
import { getCachedUserProfile, mergeUserProfile } from "@/utils/profileValidation";
import { supabase } from "@/integrations/supabase/client";

interface LayoutProps {
  children: ReactNode;
  hideNavbar?: boolean;
  hideFooter?: boolean;
}

const Layout = ({ children, hideNavbar = false, hideFooter = false }: LayoutProps) => {
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileData, setProfileData] = useState<any>(null);

  useEffect(() => {
    const handleOpenModal = async () => {
      // Refresh current user data if available
      const { data: { user } } = await supabase.auth.getUser();
      const cached = getCachedUserProfile(user?.id);
      const merged = user ? mergeUserProfile(user, cached) : (cached || {});
      setProfileData(merged);
      setProfileModalOpen(true);
    };

    window.addEventListener("outgo-open-profile-completion", handleOpenModal);
    return () => {
      window.removeEventListener("outgo-open-profile-completion", handleOpenModal);
    };
  }, []);

  return (
    <div className="min-h-screen flex flex-col">
      {!hideNavbar && <Navbar />}
      <main className={`flex-1 ${!hideNavbar ? "pt-16 lg:pt-20" : ""}`}>
        {children}
      </main>
      {!hideFooter && <Footer />}

      <ProfileCompletionModal
        open={profileModalOpen}
        onOpenChange={setProfileModalOpen}
        initialData={profileData}
        onProfileUpdated={(updated) => {
          setProfileData(updated);
        }}
      />
    </div>
  );
};

export default Layout;

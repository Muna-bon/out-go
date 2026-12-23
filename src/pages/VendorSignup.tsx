import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  Building2,
  Upload,
  Check,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  X,
  FileText,
  RefreshCw,
  MapPin,
} from "lucide-react";
import Layout from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useUserLocation } from "@/context/LocationContext";
import { moderateContent, logSafetyFlag } from "@/utils/moderation";
import {
  calculateFeeBreakdown,
  formatMoney,
  getPlatformFeeConfig,
} from "@/lib/payments";

const steps = [
  { id: 1, title: "Business Info", description: "Basic details" },
  { id: 2, title: "Services & Plans", description: "Offerings & pricing" },
  { id: 3, title: "Verification", description: "Required documents" },
  { id: 4, title: "Review", description: "Confirm & submit" },
];

const businessTypes = [
  "Fitness Center / Gym",
  "Yoga / Pilates Studio",
  "CrossFit Box",
  "Wellness Center",
  "Sports Training Facility",
  "Dance Studio",
  "Martial Arts",
  "Swimming Pool / Aquatics",
  "Other",
];

const serviceOptions = [
  "Weight Training",
  "Cardio Equipment",
  "Group Classes",
  "Personal Training",
  "Yoga",
  "Pilates",
  "CrossFit",
  "HIIT",
  "Swimming",
  "Sauna / Steam",
  "Massage / Spa",
  "Nutrition Coaching",
];

const VendorSignup = () => {
  const navigate = useNavigate();
  const { location: detectedCity, isLocating, detectLocation } = useUserLocation();
  const feeConfig = getPlatformFeeConfig();

  const [currentStep, setCurrentStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);

  const [formData, setFormData] = useState({
    businessName: "",
    businessType: "",
    email: "",
    phone: "",
    address: "",
    city: "",
    description: "",
    services: [] as string[],
    operatingHours: "",
    membershipPrice: "",
    website: "",
    agreedToTerms: false,
  });

  const [uploadedDocs, setUploadedDocs] = useState<
    Record<string, { name: string; size: string; dataUrl?: string }>
  >({});

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      setCurrentUser(user || null);
      if (user?.email && !formData.email) {
        setFormData((prev) => ({ ...prev, email: user.email || "" }));
      }
    });
  }, []);

  useEffect(() => {
    if (detectedCity && detectedCity !== "Detecting location..." && !formData.city) {
      setFormData((prev) => ({ ...prev, city: detectedCity }));
    }
  }, [detectedCity]);

  const handleDocUpload = (docKey: string, file: File) => {
    if (file.size > 10 * 1024 * 1024) {
      toast.error("File size must be under 10MB");
      return;
    }
    const sizeStr = (file.size / (1024 * 1024)).toFixed(2) + " MB";
    const reader = new FileReader();
    reader.onload = () => {
      setUploadedDocs((prev) => ({
        ...prev,
        [docKey]: {
          name: file.name,
          size: sizeStr,
          dataUrl: typeof reader.result === "string" ? reader.result : undefined,
        },
      }));
      toast.success(`Uploaded: ${file.name}`);
    };
    reader.readAsDataURL(file);
  };

  const removeDoc = (docKey: string) => {
    setUploadedDocs((prev) => {
      const next = { ...prev };
      delete next[docKey];
      return next;
    });
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const toggleService = (service: string) => {
    setFormData({
      ...formData,
      services: formData.services.includes(service)
        ? formData.services.filter((s) => s !== service)
        : [...formData.services, service],
    });
  };

  // Strictly validate ALL compulsory fields per step before letting user advance
  const handleNext = async () => {
    if (currentStep === 1) {
      const { businessName, businessType, email, phone, address, city } = formData;
      if (!businessName.trim()) {
        toast.error("Please enter your Business Name.");
        return;
      }
      if (!businessType.trim()) {
        toast.error("Please select your Business Type.");
        return;
      }
      if (!email.trim() || !email.includes("@")) {
        toast.error("Please enter a valid Business Email address.");
        return;
      }
      if (!phone.trim() || phone.trim().length < 7) {
        toast.error("Please enter a valid Phone Number.");
        return;
      }
      if (!address.trim()) {
        toast.error("Please enter your Business Address.");
        return;
      }
      if (!city.trim() || city.trim() === "Detecting location...") {
        toast.error("Please enter or detect your City.");
        return;
      }
      setCurrentStep(2);
      return;
    }

    if (currentStep === 2) {
      const { services, operatingHours, description, membershipPrice } = formData;
      if (services.length === 0) {
        toast.error("Please select at least one service you offer.");
        return;
      }
      if (!operatingHours.trim()) {
        toast.error("Please enter your Operating Hours.");
        return;
      }
      const parsedPrice = parseFloat(membershipPrice || "0") || 0;
      if (parsedPrice <= 0) {
        toast.error("Please enter your Monthly Membership / Pass Price (must be greater than 0).");
        return;
      }
      if (!description.trim() || description.trim().length < 15) {
        toast.error("Please enter a Business Description (at least 15 characters).");
        return;
      }

      const safety = moderateContent(`${formData.businessName} ${description}`);
      if (!safety.allowed) {
        await logSafetyFlag({
          context: "Vendor Signup Application",
          content: `${formData.businessName} — ${description}`,
          category: safety.category || "Inappropriate Listing",
          targetType: "vendor",
        });
        toast.error("Content blocked for safety", {
          description: safety.reason || "Business description must follow OutGo guidelines.",
        });
        return;
      }

      setCurrentStep(3);
      return;
    }

    if (currentStep === 3) {
      if (!uploadedDocs.license) {
        toast.error("Compulsory document missing", {
          description: "Please upload your Business License / Registration document before continuing.",
        });
        return;
      }
      if (!uploadedDocs.facility) {
        toast.error("Compulsory photo missing", {
          description: "Please upload Facility / Gym Photos before continuing.",
        });
        return;
      }
      setCurrentStep(4);
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleSubmit = async () => {
    if (!formData.agreedToTerms) {
      toast.error("Please agree to the Partner Terms of Service to submit.");
      return;
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      toast.error("Sign in required", {
        description: "Please sign in first so your partner listing connects to your account dashboard.",
      });
      navigate("/login");
      return;
    }

    setIsSubmitting(true);
    try {
      const membershipPriceNum = parseFloat(formData.membershipPrice || "0") || 0;

      // Ensure user exists in public.profiles
      const { data: existingProfile } = await supabase
        .from("profiles")
        .select("id")
        .eq("id", user.id)
        .maybeSingle();

      if (!existingProfile) {
        await supabase.from("profiles").insert({
          id: user.id,
          name: user.user_metadata?.full_name || formData.businessName.trim(),
          email: user.email,
          location: formData.city.trim(),
        });
      }

      // Check auto-approve setting from Admin Settings
      let initialStatus = "pending";
      try {
        const adminCfg = JSON.parse(localStorage.getItem("outgo_admin_settings") || "{}");
        if (adminCfg.autoApproveVendors) initialStatus = "active";
      } catch {}

      const { data: createdVendor, error } = await supabase
        .from("vendors")
        .insert({
          owner_id: user.id,
          business_name: formData.businessName.trim(),
          business_type: formData.businessType,
          email: formData.email.trim(),
          phone: formData.phone.trim(),
          address: formData.address.trim(),
          city: formData.city.trim(),
          operating_hours: formData.operatingHours.trim(),
          services: formData.services,
          description: formData.description.trim(),
          website: formData.website.trim() || null,
          status: initialStatus,
        })
        .select()
        .single();

      if (error) throw error;

      // Persist membership pricing & verification document summary per vendor ID
      try {
        const metaMap = JSON.parse(localStorage.getItem("outgo_vendor_pricing_meta") || "{}");
        metaMap[createdVendor.id] = {
          membershipPrice: membershipPriceNum,
          currency: feeConfig.currency,
          docs: Object.entries(uploadedDocs).map(([key, d]) => ({
            key,
            name: d.name,
            size: d.size,
          })),
        };
        localStorage.setItem("outgo_vendor_pricing_meta", JSON.stringify(metaMap));
      } catch {}

      // Alert Admins (maimunahussaini66@gmail.com) of new vendor application
      try {
        const { data: admins } = await supabase
          .from("profiles")
          .select("id")
          .or(`email.eq.maimunahussaini66@gmail.com,role.in.(admin,super_admin)`);
        const adminIds = (admins || []).map((a: any) => a.id);
        await Promise.all(
          adminIds.map((aid: string) =>
            supabase.from("notifications").insert({
              user_id: aid,
              type: "system",
              title: `New Partner Application: ${formData.businessName.trim()}`,
              message: `${formData.businessType} in ${formData.city} submitted application & documents for review.`,
              link: "/admin/vendors",
              read: false,
            })
          )
        );
      } catch {}

      toast.success("Partner application submitted!", {
        description:
          initialStatus === "active"
            ? "Your business listing is now active on OutGo!"
            : "Your listing is saved and pending admin approval.",
      });
      navigate("/vendor-dashboard");
    } catch (err: any) {
      toast.error(err?.message || "Failed to submit partner application.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const parsedMembership = parseFloat(formData.membershipPrice || "0") || 0;
  const feeBreakdown = calculateFeeBreakdown(parsedMembership, "gym_membership");

  return (
    <Layout>
      <section className="py-10 sm:py-12 bg-muted/30 min-h-screen">
        <div className="container-app max-w-4xl">
          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center mb-10"
          >
            <div className="w-14 h-14 bg-primary text-primary-foreground rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-sm">
              <Building2 className="h-7 w-7" />
            </div>
            <h1 className="text-3xl md:text-4xl font-bold tracking-tight mb-2">
              Become an OutGo Partner
            </h1>
            <p className="text-muted-foreground text-sm sm:text-base max-w-xl mx-auto">
              List your gym, studio, or wellness center, accept digital memberships, and track every customer interaction.
            </p>
          </motion.div>

          {/* Progress Steps */}
          <div className="flex items-center justify-center mb-10">
            {steps.map((step, index) => (
              <div key={step.id} className="flex items-center">
                <div className="flex flex-col items-center">
                  <div
                    className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center font-semibold text-sm transition-colors ${
                      currentStep >= step.id
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {currentStep > step.id ? <Check className="h-5 w-5" /> : step.id}
                  </div>
                  <span className="text-xs mt-2 text-muted-foreground hidden sm:block whitespace-nowrap">
                    {step.title}
                  </span>
                </div>
                {index < steps.length - 1 && (
                  <div
                    className={`w-8 sm:w-20 h-1 mx-1.5 sm:mx-2 rounded ${
                      currentStep > step.id ? "bg-primary" : "bg-muted"
                    }`}
                  />
                )}
              </div>
            ))}
          </div>

          {/* Form Card */}
          <motion.div
            key={currentStep}
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            className="bg-card border border-border rounded-2xl p-5 sm:p-8 md:p-10 shadow-sm"
          >
            {currentStep === 1 && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-xl font-semibold">Business Information</h2>
                  <p className="text-xs text-muted-foreground mt-1">
                    All fields marked with * are compulsory to proceed.
                  </p>
                </div>
                <div className="grid md:grid-cols-2 gap-5">
                  <div>
                    <Label htmlFor="businessName">Business Name *</Label>
                    <Input
                      id="businessName"
                      name="businessName"
                      value={formData.businessName}
                      onChange={handleInputChange}
                      placeholder="Your gym or studio name"
                      className="mt-2 h-11"
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="businessType">Business Type *</Label>
                    <select
                      id="businessType"
                      name="businessType"
                      value={formData.businessType}
                      onChange={(e) => setFormData({ ...formData, businessType: e.target.value })}
                      className="mt-2 flex h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      required
                    >
                      <option value="">Select type</option>
                      {businessTypes.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <Label htmlFor="email">Business Email *</Label>
                    <Input
                      id="email"
                      name="email"
                      type="email"
                      value={formData.email}
                      onChange={handleInputChange}
                      placeholder="contact@yourbusiness.com"
                      className="mt-2 h-11"
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="phone">Phone Number *</Label>
                    <Input
                      id="phone"
                      name="phone"
                      value={formData.phone}
                      onChange={handleInputChange}
                      placeholder="+234 800 000 0000"
                      className="mt-2 h-11"
                      required
                    />
                  </div>
                  <div className="md:col-span-2">
                    <Label htmlFor="address">Street Address *</Label>
                    <Input
                      id="address"
                      name="address"
                      value={formData.address}
                      onChange={handleInputChange}
                      placeholder="Street name and building number"
                      className="mt-2 h-11"
                      required
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between">
                      <Label htmlFor="city">City *</Label>
                      <button
                        type="button"
                        onClick={async () => {
                          const c = await detectLocation(false);
                          if (c) setFormData((prev) => ({ ...prev, city: c }));
                        }}
                        disabled={isLocating}
                        className="text-xs text-primary hover:underline flex items-center gap-1"
                      >
                        <RefreshCw className={`h-3 w-3 ${isLocating ? "animate-spin" : ""}`} />
                        {isLocating ? "Detecting..." : "Auto-detect"}
                      </button>
                    </div>
                    <div className="relative mt-2">
                      <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="city"
                        name="city"
                        value={formData.city}
                        onChange={handleInputChange}
                        placeholder="Abuja, Lagos, New York..."
                        className="pl-9 h-11"
                        required
                      />
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="website">Website (optional)</Label>
                    <Input
                      id="website"
                      name="website"
                      value={formData.website}
                      onChange={handleInputChange}
                      placeholder="https://yourbusiness.com"
                      className="mt-2 h-11"
                    />
                  </div>
                </div>
              </div>
            )}

            {currentStep === 2 && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-xl font-semibold">Services &amp; Membership Plan</h2>
                  <p className="text-xs text-muted-foreground mt-1">
                    Define your offerings and monthly membership plan rate for members booking through OutGo.
                  </p>
                </div>

                <div>
                  <Label>Select Services You Offer * ({formData.services.length} selected)</Label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 mt-3">
                    {serviceOptions.map((service) => (
                      <button
                        key={service}
                        type="button"
                        onClick={() => toggleService(service)}
                        className={`p-3 rounded-xl border text-xs sm:text-sm font-medium transition-colors text-left ${
                          formData.services.includes(service)
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border hover:border-primary/50"
                        }`}
                      >
                        {formData.services.includes(service) ? "✓ " : ""}
                        {service}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-5">
                  <div>
                    <Label htmlFor="operatingHours">Operating Hours *</Label>
                    <Input
                      id="operatingHours"
                      name="operatingHours"
                      value={formData.operatingHours}
                      onChange={handleInputChange}
                      placeholder="e.g., Mon-Sat: 6AM-10PM"
                      className="mt-2 h-11"
                      required
                    />
                  </div>

                  <div>
                    <Label htmlFor="membershipPrice">
                      Monthly Membership Rate ({feeConfig.currency}) *
                    </Label>
                    <Input
                      id="membershipPrice"
                      name="membershipPrice"
                      type="number"
                      min="1"
                      value={formData.membershipPrice}
                      onChange={handleInputChange}
                      placeholder={feeConfig.currency === "NGN" ? "e.g., 25000" : "e.g., 45"}
                      className="mt-2 h-11"
                      required
                    />
                  </div>
                </div>

                {parsedMembership > 0 && (
                  <div className="rounded-xl border border-border bg-muted/40 p-4 text-xs space-y-1.5">
                    <div className="flex justify-between text-muted-foreground">
                      <span>Member Monthly Payment</span>
                      <span className="font-semibold text-foreground">
                        {formatMoney(parsedMembership, feeConfig.currency)}
                      </span>
                    </div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>OutGo Membership Platform Fee ({feeBreakdown.feePercent}%)</span>
                      <span>-{formatMoney(feeBreakdown.platformFeeAmount, feeConfig.currency)}</span>
                    </div>
                    <div className="flex justify-between font-semibold text-primary pt-1.5 border-t border-border">
                      <span>Net Payout to Your Business</span>
                      <span>{formatMoney(feeBreakdown.recipientNetPayout, feeConfig.currency)}</span>
                    </div>
                  </div>
                )}

                <div>
                  <Label htmlFor="description">Business Description * (min 15 characters)</Label>
                  <Textarea
                    id="description"
                    name="description"
                    value={formData.description}
                    onChange={handleInputChange}
                    placeholder="Describe your equipment, classes, coaching quality, and member atmosphere..."
                    className="mt-2 min-h-[120px]"
                    required
                  />
                </div>
              </div>
            )}

            {currentStep === 3 && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-xl font-semibold mb-1">Verification Documents</h2>
                  <p className="text-muted-foreground text-xs sm:text-sm">
                    Upload your Business License and Facility Photos (compulsory *) to proceed to review.
                  </p>
                </div>

                {[
                  {
                    key: "license",
                    required: true,
                    title: "Business License / Registration *",
                    desc: "Government issued business registration or trade license",
                  },
                  {
                    key: "facility",
                    required: true,
                    title: "Facility / Gym Photos *",
                    desc: "Clear photo of your gym floor, studio, or training area",
                  },
                  {
                    key: "insurance",
                    required: false,
                    title: "Liability Insurance Certificate (Optional)",
                    desc: "Commercial general liability certificate if applicable",
                  },
                ].map((doc) => {
                  const uploaded = uploadedDocs[doc.key];
                  return (
                    <div
                      key={doc.key}
                      className={`border-2 border-dashed rounded-2xl p-5 transition-all ${
                        uploaded
                          ? "border-emerald-500/50 bg-emerald-500/5"
                          : "border-border hover:border-primary/50 hover:bg-muted/20"
                      }`}
                    >
                      <input
                        type="file"
                        id={`doc-${doc.key}`}
                        accept=".pdf,.png,.jpg,.jpeg,.webp"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleDocUpload(doc.key, file);
                        }}
                        className="hidden"
                      />

                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-start gap-3.5 min-w-0">
                          <div
                            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                              uploaded
                                ? "bg-emerald-500/10 text-emerald-600"
                                : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {uploaded ? (
                              <CheckCircle2 className="h-5 w-5" />
                            ) : (
                              <FileText className="h-5 w-5" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-sm">{doc.title}</p>
                            <p className="text-xs text-muted-foreground mt-0.5 truncate">
                              {uploaded ? (
                                <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                                  {uploaded.name} ({uploaded.size})
                                </span>
                              ) : (
                                doc.desc
                              )}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {uploaded ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => removeDoc(doc.key)}
                              className="text-xs text-destructive hover:bg-destructive/10"
                            >
                              <X className="h-3.5 w-3.5 mr-1" />
                              Remove
                            </Button>
                          ) : (
                            <label
                              htmlFor={`doc-${doc.key}`}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 transition-colors cursor-pointer"
                            >
                              <Upload className="h-3.5 w-3.5" />
                              Browse File
                            </label>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {currentStep === 4 && (
              <div className="space-y-6">
                <h2 className="text-xl font-semibold">Review Your Partner Application</h2>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="p-4 bg-muted/40 border border-border rounded-xl space-y-1">
                    <h3 className="font-medium text-xs uppercase text-muted-foreground">Business Info</h3>
                    <p className="font-semibold text-base">{formData.businessName}</p>
                    <p className="text-sm text-muted-foreground">{formData.businessType}</p>
                    <p className="text-sm text-muted-foreground">
                      {formData.address}, {formData.city}
                    </p>
                  </div>

                  <div className="p-4 bg-muted/40 border border-border rounded-xl space-y-1">
                    <h3 className="font-medium text-xs uppercase text-muted-foreground">Contact &amp; Pricing</h3>
                    <p className="text-sm">{formData.email}</p>
                    <p className="text-sm">{formData.phone}</p>
                    <p className="text-sm font-semibold text-primary pt-1">
                      Monthly Membership: {formatMoney(parsedMembership, feeConfig.currency)}
                    </p>
                  </div>
                </div>

                <div className="p-4 bg-muted/40 border border-border rounded-xl">
                  <h3 className="font-medium text-xs uppercase text-muted-foreground mb-2">
                    Services Offered
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {formData.services.map((service) => (
                      <span
                        key={service}
                        className="px-3 py-1 bg-primary/10 text-primary rounded-full text-xs font-medium"
                      >
                        {service}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-start gap-3 pt-2">
                  <Checkbox
                    id="terms"
                    checked={formData.agreedToTerms}
                    onCheckedChange={(checked) =>
                      setFormData({ ...formData, agreedToTerms: checked as boolean })
                    }
                  />
                  <Label htmlFor="terms" className="text-xs sm:text-sm leading-relaxed cursor-pointer">
                    I agree to the OutGo Partner Terms of Service, platform fee structure ({feeBreakdown.feePercent}% per paid membership transaction), and confirm all submitted business details are authentic.
                  </Label>
                </div>
              </div>
            )}

            {/* Navigation Buttons */}
            <div className="flex justify-between mt-8 pt-6 border-t border-border">
              <Button
                type="button"
                variant="outline"
                onClick={handleBack}
                disabled={currentStep === 1 || isSubmitting}
                className="gap-2 rounded-xl"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </Button>
              {currentStep < 4 ? (
                <Button type="button" onClick={handleNext} className="gap-2 rounded-xl">
                  Continue
                  <ArrowRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button
                  type="button"
                  onClick={handleSubmit}
                  disabled={!formData.agreedToTerms || isSubmitting}
                  className="gap-2 rounded-xl"
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    <>
                      Submit Application
                      <Check className="h-4 w-4" />
                    </>
                  )}
                </Button>
              )}
            </div>
          </motion.div>
        </div>
      </section>
    </Layout>
  );
};

export default VendorSignup;

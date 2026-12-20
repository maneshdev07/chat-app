import React, { useMemo, useState } from 'react';
import { Card, Form, Button, Alert, Row, Col } from 'react-bootstrap';
import { useAuth } from '../../contexts/AuthContext';
import axios from 'axios';
import CameraCapture from '../Chat/CameraCapture';
import ImageCropModal from '../Shared/ImageCropModal';
import { mediaUrl } from '../../utils/media';
import { LANGUAGES } from '../../utils/languages';
import { ImagePlus, Camera, Save, Image as ImageIcon, Trash2 } from 'lucide-react';

const UserProfile = ({ onClose }) => {
  const { user, updateUser } = useAuth();
  const [formData, setFormData] = useState({
    username: user?.username || '',
    email: user?.email || '',
    gender: user?.gender || 'prefer_not_to_say',
    dateOfBirth: user?.dateOfBirth ? new Date(user.dateOfBirth).toISOString().split('T')[0] : '',
    address: user?.address || '',
    bio: user?.bio || '',
    preferredLanguage: user?.preferredLanguage || 'en',
    aiPrompt:
      user?.aiPrompt ||
      'You are Ayrene ✦, the calm multilingual studio guide. Keep replies concise, kind, and translate to the recipient’s preferred language.',
    autoTranslate: user?.autoTranslate ?? true
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('');
  const [instantApply, setInstantApply] = useState(true);
  const [showCamera, setShowCamera] = useState(false);
  const [cropSrc, setCropSrc] = useState(null); // objectURL awaiting crop
  const [bannerBusy, setBannerBusy] = useState(false);
  const avatarInputRef = React.useRef(null);
  const bannerInputRef = React.useRef(null);

  const previewPalette = useMemo(
    () => ({
      card: 'var(--color-card-background)',
      accent: 'var(--color-accent)',
      primary: 'var(--color-primary)',
      text: 'var(--color-text-primary)',
      muted: 'var(--color-text-muted)'
    }),
    []
  );

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });

    if (instantApply) {
      updateUser({
        [e.target.name]:
          e.target.type === 'checkbox' ? e.target.checked : e.target.value
      });
    }
  };

  const handleSwitchChange = (e) => {
    const value = e.target.checked;
    setFormData({
      ...formData,
      [e.target.name]: value
    });

    if (instantApply) {
      updateUser({ [e.target.name]: value });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    try {
      const response = await axios.put('http://localhost:5000/api/users/profile', {
        username: formData.username,
        gender: formData.gender,
        dateOfBirth: formData.dateOfBirth || null,
        address: formData.address,
        bio: formData.bio,
        preferredLanguage: formData.preferredLanguage,
        aiPrompt: formData.aiPrompt,
        autoTranslate: formData.autoTranslate
      });

      updateUser(response.data.user);
      setMessage('Profile updated successfully!');
      setMessageType('success');
    } catch (error) {
      const serverErrors = error.response?.data?.errors;
      setMessage(
        error.response?.data?.message ||
        (Array.isArray(serverErrors) && serverErrors[0]?.msg) ||
        'Failed to update profile'
      );
      setMessageType('danger');
    } finally {
      setLoading(false);
    }
  };

  const isValidImage = (file) =>
    file && file.type && ['image/jpeg', 'image/png', 'image/webp'].includes(file.type) && file.size <= 5 * 1024 * 1024;

  const openCropForFile = (file) => {
    if (!file) return;
    if (!isValidImage(file)) {
      setMessage('Please choose a JPG, PNG or WEBP image under 5MB.');
      setMessageType('danger');
      return;
    }
    setCropSrc(URL.createObjectURL(file));
  };

  const handleAvatarFile = (e) => {
    openCropForFile(e.target.files?.[0]);
    e.target.value = '';
  };

  const handleCameraCapture = (file) => {
    openCropForFile(file);
  };

  const uploadAvatar = async (file) => {
    const formData = new FormData();
    formData.append('avatar', file);

    try {
      const response = await axios.post('http://localhost:5000/api/users/avatar', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });

      updateUser({ avatar: response.data.avatar });
      setMessage('Avatar updated successfully!');
      setMessageType('success');
    } catch (error) {
      setMessage(error.response?.data?.message || 'Failed to upload avatar');
      setMessageType('danger');
    }
  };

  const handleBannerFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setMessage('Banner must be a JPG, PNG or WebP image.');
      setMessageType('danger');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setMessage('Banner image must be under 8MB.');
      setMessageType('danger');
      return;
    }
    setBannerBusy(true);
    try {
      const formData = new FormData();
      formData.append('banner', file);
      const response = await axios.post('http://localhost:5000/api/users/banner', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      updateUser({ banner: response.data.banner });
      setMessage('Banner updated successfully!');
      setMessageType('success');
    } catch (error) {
      setMessage(error.response?.data?.message || 'Failed to upload banner');
      setMessageType('danger');
    } finally {
      setBannerBusy(false);
    }
  };

  const handleRemoveBanner = async () => {
    setBannerBusy(true);
    try {
      await axios.delete('http://localhost:5000/api/users/banner');
      updateUser({ banner: '' });
      setMessage('Banner removed.');
      setMessageType('success');
    } catch (error) {
      setMessage(error.response?.data?.message || 'Failed to remove banner');
      setMessageType('danger');
    } finally {
      setBannerBusy(false);
    }
  };

  const handleCropConfirm = async (file) => {
    if (cropSrc) URL.revokeObjectURL(cropSrc);
    setCropSrc(null);
    await uploadAvatar(file);
  };

  return (
    <div className="user-profile-root" style={{ backgroundColor: 'var(--color-background)' }}>
      {/* Header */}
      <div 
        className="p-3 border-bottom d-flex align-items-center"
        style={{ 
          backgroundColor: 'var(--color-card-background)',
          borderColor: 'var(--color-border)'
        }}
      >
        <Button
          variant="link"
          className="p-0 me-3"
          onClick={onClose}
          style={{ color: 'var(--color-text-secondary)' }}
        >
          ←
        </Button>
        <h5 className="mb-0" style={{ color: 'var(--color-text-primary)' }}>
          Profile Settings
        </h5>
      </div>

      {/* Content */}
      <div className="p-4">
        <div className="row justify-content-center">
          <div className="col-lg-10">
            <Row className="g-4">
              <Col md={5}>
                <Card className="studio-blur-card h-100">
                  <Card.Body>
                    {message && (
                      <Alert variant={messageType} className="slide-in">
                        {message}
                      </Alert>
                    )}

                    {/* Avatar Section */}
                    <div className="text-center mb-4">
                      <div 
                        className="rounded-circle d-inline-flex align-items-center justify-content-center mb-3 gradient-outline profile-avatar overflow-hidden"
                        style={{
                          width: '110px',
                          height: '110px',
                          backgroundColor: 'var(--color-primary)',
                          color: '#1A1405',
                          fontSize: '2.4rem',
                          fontWeight: 'bold',
                          boxShadow: '0 10px 30px rgba(0,0,0,0.08)'
                        }}
                      >
                        {user?.avatar ? (
                          <img
                            src={mediaUrl(user.avatar)}
                            alt="Profile"
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                        ) : (
                          formData?.username?.charAt(0)?.toUpperCase()
                        )}
                      </div>
                      
                      <div className="d-flex justify-content-center gap-2">
                        <input
                          type="file"
                          ref={avatarInputRef}
                          accept="image/jpeg,image/png,image/webp"
                          style={{ display: 'none' }}
                          onChange={handleAvatarFile}
                        />
                        <Button
                          variant="outline-primary"
                          size="sm"
                          onClick={() => avatarInputRef.current?.click()}
                          style={{
                            borderRadius: 'var(--border-radius-lg)'
                          }}
                        >
                          <ImagePlus size={15} style={{ verticalAlign: '-2px', marginRight: 5 }} />
                          Upload
                        </Button>
                        <Button
                          variant="outline-secondary"
                          size="sm"
                          onClick={() => setShowCamera(true)}
                          style={{
                            borderRadius: 'var(--border-radius-lg)'
                          }}
                        >
                          <Camera size={15} style={{ verticalAlign: '-2px', marginRight: 5 }} />
                          Camera
                        </Button>
                      </div>
                    </div>

                    {/* Profile Banner */}
                    <div className="mb-4">
                      <div className="d-flex justify-content-between align-items-center mb-2">
                        <small style={{ color: 'var(--color-text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                          Profile Banner
                        </small>
                      </div>
                      <div
                        className="profile-banner-preview rounded-3 mb-2"
                        style={{
                          height: '90px',
                          background: user?.banner
                            ? `url(${mediaUrl(user.banner)}) center/cover`
                            : 'linear-gradient(120deg, #1E293B, #0B1120)'
                        }}
                      />
                      <input
                        type="file"
                        ref={bannerInputRef}
                        accept="image/jpeg,image/png,image/webp"
                        style={{ display: 'none' }}
                        onChange={handleBannerFile}
                      />
                      <div className="d-flex gap-2">
                        <Button
                          variant="outline-primary"
                          size="sm"
                          onClick={() => bannerInputRef.current?.click()}
                          disabled={bannerBusy}
                          style={{ borderRadius: 'var(--border-radius-lg)' }}
                        >
                          {bannerBusy ? (
                            <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true" />
                          ) : (
                            <ImageIcon size={15} style={{ verticalAlign: '-2px', marginRight: 5 }} />
                          )}
                          {user?.banner ? 'Change banner' : 'Upload banner'}
                        </Button>
                        {user?.banner && (
                          <Button
                            variant="outline-danger"
                            size="sm"
                            onClick={handleRemoveBanner}
                            disabled={bannerBusy}
                            style={{ borderRadius: 'var(--border-radius-lg)' }}
                          >
                            <Trash2 size={15} style={{ verticalAlign: '-2px', marginRight: 5 }} />
                            Remove
                          </Button>
                        )}
                      </div>
                      <Form.Text style={{ color: 'var(--color-text-muted)' }}>
                        JPG, PNG or WebP · max 8MB · shown on your public profile
                      </Form.Text>
                    </div>

                    {/* Live Preview */}
                    <div className="p-3 rounded-4" style={{ backgroundColor: previewPalette.card, boxShadow: 'var(--shadow-md)' }}>
                      <div className="d-flex align-items-center mb-3">
                        <div 
                          className="rounded-circle d-flex align-items-center justify-content-center me-3 overflow-hidden"
                          style={{
                            width: '48px',
                            height: '48px',
                            backgroundColor: previewPalette.accent,
                            color: previewPalette.text,
                            fontWeight: 700,
                            fontSize: '1.1rem'
                          }}
                        >
                          {user?.avatar ? (
                            <img
                              src={mediaUrl(user.avatar)}
                              alt="Profile"
                              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                            />
                          ) : (
                            formData?.username?.charAt(0)?.toUpperCase()
                          )}
                        </div>
                        <div>
                          <div style={{ fontWeight: 600, color: previewPalette.text }}>
                            {formData.username || 'Studio Friend'}
                          </div>
                          <small style={{ color: previewPalette.muted }}>
                            {formData.preferredLanguage?.toUpperCase()} · {formData.autoTranslate ? 'Auto-translate ON' : 'Auto-translate OFF'}
                          </small>
                        </div>
                      </div>
                      <div className="d-flex flex-wrap gap-2 mb-3">
                        <span className="pill-tag">Calm · Pastel · Kind</span>
                        <span className="pill-tag">Realtime updates</span>
                        <span className="pill-tag">Gemini hook ready</span>
                      </div>
                      <div className="ai-preview">
                        <small className="text-uppercase" style={{ letterSpacing: '0.08em', color: previewPalette.muted }}>
                          AI Prompt (live)
                        </small>
                        <div style={{ color: previewPalette.text, fontWeight: 500, marginTop: '6px' }}>
                          {formData.aiPrompt?.slice(0, 180) || 'Set your studio prompt to guide Ayrene’s tone and translations.'}
                          {formData.aiPrompt?.length > 180 ? '…' : ''}
                        </div>
                      </div>
                    </div>

                    <div className="d-flex justify-content-between align-items-center mt-4">
                      <div className="d-flex align-items-center">
                        <Form.Check
                          type="switch"
                          id="instant-apply"
                          label="Instant profile apply"
                          checked={instantApply}
                          onChange={(e) => setInstantApply(e.target.checked)}
                          style={{ fontWeight: 500 }}
                        />
                      </div>
                      <div className="d-flex align-items-center">
                        <span className="online-indicator online me-2"></span>
                        <span style={{ color: 'var(--color-text-secondary)', fontWeight: 500 }}>
                          Online
                        </span>
                      </div>
                    </div>
                  </Card.Body>
                </Card>
              </Col>

              <Col md={7}>
                <Card className="h-100">
                  <Card.Body>
                    <Form onSubmit={handleSubmit}>
                      <div className="d-flex justify-content-between align-items-center mb-3">
                        <div>
                          <h6 className="mb-1" style={{ color: 'var(--color-text-primary)' }}>Profile Basics</h6>
                          <small style={{ color: 'var(--color-text-muted)' }}>Update your studio identity and contact details.</small>
                        </div>
                        <Form.Check
                          type="switch"
                          id="auto-translate"
                          name="autoTranslate"
                          label="Auto-translate"
                          checked={formData.autoTranslate}
                          onChange={handleSwitchChange}
                        />
                      </div>

                      <Row className="g-3">
                        <Col md={6}>
                          <Form.Group>
                            <Form.Label>Username</Form.Label>
                            <Form.Control
                              type="text"
                              name="username"
                              value={formData.username}
                              onChange={handleChange}
                              placeholder="Enter username"
                              required
                              minLength={3}
                              maxLength={30}
                              style={{ borderRadius: 'var(--border-radius-lg)' }}
                            />
                          </Form.Group>
                        </Col>
                        <Col md={6}>
                          <Form.Group>
                            <Form.Label>Email Address</Form.Label>
                            <Form.Control
                              type="email"
                              value={formData.email}
                              disabled
                              style={{ 
                                borderRadius: 'var(--border-radius-lg)',
                                backgroundColor: 'var(--color-background)'
                              }}
                            />
                            <Form.Text className="text-muted">
                              Email cannot be changed
                            </Form.Text>
                          </Form.Group>
                        </Col>
                      </Row>

                      <Row className="g-3 mt-1">
                        <Col md={6}>
                          <Form.Group>
                            <Form.Label>Gender</Form.Label>
                            <Form.Select
                              name="gender"
                              value={formData.gender}
                              onChange={handleChange}
                              style={{ borderRadius: 'var(--border-radius-lg)' }}
                            >
                              <option value="male">Male</option>
                              <option value="female">Female</option>
                              <option value="other">Other</option>
                              <option value="prefer_not_to_say">Prefer not to say</option>
                            </Form.Select>
                          </Form.Group>
                        </Col>
                        <Col md={6}>
                          <Form.Group>
                            <Form.Label>Date of Birth</Form.Label>
                            <Form.Control
                              type="date"
                              name="dateOfBirth"
                              value={formData.dateOfBirth}
                              onChange={handleChange}
                              style={{ borderRadius: 'var(--border-radius-lg)' }}
                            />
                          </Form.Group>
                        </Col>
                      </Row>

                      <Form.Group className="mt-3">
                        <Form.Label>Address</Form.Label>
                        <Form.Control
                          as="textarea"
                          rows={3}
                          name="address"
                          value={formData.address}
                          onChange={handleChange}
                          placeholder="Enter your address"
                          maxLength={200}
                          style={{ borderRadius: 'var(--border-radius-lg)' }}
                        />
                        <Form.Text className="text-muted">
                          {formData.address.length}/200 characters
                        </Form.Text>
                      </Form.Group>

                      <Form.Group className="mt-3">
                        <Form.Label>Bio</Form.Label>
                        <Form.Control
                          as="textarea"
                          rows={2}
                          name="bio"
                          value={formData.bio}
                          onChange={handleChange}
                          placeholder="Tell others a little about yourself"
                          maxLength={300}
                          style={{ borderRadius: 'var(--border-radius-lg)' }}
                        />
                        <Form.Text className="text-muted">
                          {formData.bio.length}/300 characters · shown on your public profile
                        </Form.Text>
                      </Form.Group>

                      <hr className="my-4" />

                      <div className="d-flex justify-content-between align-items-center mb-3">
                        <div>
                          <h6 className="mb-1" style={{ color: 'var(--color-text-primary)' }}>AI Prompt & Translation</h6>
                          <small style={{ color: 'var(--color-text-muted)' }}>
                            Shape Ayrene’s tone and language preferences for instant multilingual replies.
                          </small>
                        </div>
                        <Form.Check
                          type="switch"
                          id="instant-prompt-preview"
                          label="Live preview"
                          checked
                          disabled
                        />
                      </div>

                      <Row className="g-3">
                        <Col md={6}>
                          <Form.Group>
                            <Form.Label>Preferred Language</Form.Label>
                            <Form.Select
                              name="preferredLanguage"
                              value={formData.preferredLanguage}
                              onChange={handleChange}
                              style={{ borderRadius: 'var(--border-radius-lg)' }}
                            >
                              {Object.entries(LANGUAGES).map(([code, name]) => (
                                <option key={code} value={code}>{name}</option>
                              ))}
                            </Form.Select>
                          </Form.Group>
                        </Col>
                        <Col md={6}>
                          <Form.Group>
                            <Form.Label>Response Style</Form.Label>
                            <Form.Select
                              name="responseStyle"
                              value="calm"
                              disabled
                              style={{ borderRadius: 'var(--border-radius-lg)', backgroundColor: 'var(--color-background)' }}
                            >
                              <option value="calm">Calm (Neutral Happiness)</option>
                              <option value="crisp">Crisp</option>
                              <option value="playful">Playful</option>
                            </Form.Select>
                            <Form.Text className="text-muted">Using Neutral Happiness Studio defaults.</Form.Text>
                          </Form.Group>
                        </Col>
                      </Row>

                      <Form.Group className="mt-3">
                        <Form.Label>AI Studio Prompt</Form.Label>
                        <Form.Control
                          as="textarea"
                          rows={5}
                          name="aiPrompt"
                          value={formData.aiPrompt}
                          onChange={handleChange}
                          placeholder="Describe how Ayrene should translate, tone, and respond."
                          maxLength={600}
                          style={{ borderRadius: 'var(--border-radius-lg)', fontFamily: 'var(--font-family-primary)' }}
                        />
                        <div className="d-flex justify-content-between mt-1">
                          <Form.Text className="text-muted">
                            Guides the Gemini translation/AI hook for this user.
                          </Form.Text>
                          <Form.Text className="text-muted">
                            {formData.aiPrompt.length}/600
                          </Form.Text>
                        </div>
                      </Form.Group>

                      <div className="d-grid gap-2 mt-4">
                        <Button
                          type="submit"
                          disabled={loading}
                          style={{
                            backgroundColor: 'var(--color-primary)',
                            borderColor: 'var(--color-primary)',
                            borderRadius: 'var(--border-radius-lg)',
                            padding: 'var(--spacing-sm) var(--spacing-lg)',
                            fontWeight: '600',
                            color: '#1A1405'
                          }}
                        >
                          {loading ? 'Updating...' : (
                            <>
                              <Save size={16} style={{ verticalAlign: '-3px', marginRight: 6 }} />
                              Save & Sync Profile
                            </>
                          )}
                        </Button>
                      </div>
                    </Form>
                  </Card.Body>
                </Card>
              </Col>
            </Row>
          </div>
        </div>
      </div>

      {showCamera && (
        <CameraCapture
          onCapture={handleCameraCapture}
          onClose={() => setShowCamera(false)}
        />
      )}
      {cropSrc && (
        <ImageCropModal
          imageSrc={cropSrc}
          onConfirm={handleCropConfirm}
          onClose={() => { URL.revokeObjectURL(cropSrc); setCropSrc(null); }}
        />
      )}
    </div>
  );
};

export default UserProfile;

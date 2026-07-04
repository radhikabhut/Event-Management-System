/**
 * components/admin/EventFormModal.jsx
 *
 * Popups to Add or Edit events.
 * Handles validation for:
 *  - Date must be in the future.
 *  - Capacity must be >= 1.
 */
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'react-toastify';
import FormInput from '../ui/FormInput.jsx';
import LoadingButton from '../ui/LoadingButton.jsx';
import { createEvent, updateEvent } from '../../services/admin.service.js';

const EventFormModal = ({ isOpen, onClose, eventToEdit, onSaveSuccess }) => {
  const isEdit = !!eventToEdit;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      title: '',
      description: '',
      location: '',
      date: '',
      capacity: 10,
      image: '',
      status: 'published',
    },
  });

  // Re-populate form when eventToEdit changes
  useEffect(() => {
    if (eventToEdit) {
      // Format date string to match local input format: YYYY-MM-DDThh:mm
      let formattedDate = '';
      if (eventToEdit.date) {
        const d = new Date(eventToEdit.date);
        const pad = (n) => String(n).padStart(2, '0');
        formattedDate = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
      }

      reset({
        title: eventToEdit.title || '',
        description: eventToEdit.description || '',
        location: eventToEdit.location || '',
        date: formattedDate,
        capacity: eventToEdit.capacity || 10,
        image: eventToEdit.image || '',
        status: eventToEdit.status || 'published',
      });
    } else {
      reset({
        title: '',
        description: '',
        location: '',
        date: '',
        capacity: 10,
        image: '',
        status: 'published',
      });
    }
  }, [eventToEdit, reset, isOpen]);

  if (!isOpen) return null;

  const onSubmit = async (data) => {
    try {
      // Convert capacity value to a number
      const payload = {
        ...data,
        capacity: parseInt(data.capacity, 10),
      };

      if (isEdit) {
        await updateEvent(eventToEdit._id, payload);
        toast.success('Event updated successfully! 🎉');
      } else {
        await createEvent(payload);
        toast.success('Event created successfully! 🎉');
      }
      onSaveSuccess();
      onClose();
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to save event.';
      toast.error(msg);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="relative w-full max-w-xl bg-slate-900 border border-slate-700/60 rounded-2xl p-6 shadow-2xl overflow-y-auto max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-6">
          <h2 className="text-xl font-bold text-white">
            {isEdit ? '✏️ Edit Event' : '✨ Create Event'}
          </h2>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <FormInput
            id="title"
            label="Event Title"
            type="text"
            placeholder="e.g. Annual Developers Hackathon"
            register={register('title', {
              required: 'Title is required',
              minLength: { value: 3, message: 'Title must be at least 3 characters' },
            })}
            error={errors.title}
          />

          <div className="flex flex-col gap-1.5">
            <label htmlFor="description" className="text-sm font-medium text-slate-300">
              Description
            </label>
            <textarea
              id="description"
              placeholder="Tell people what your event is about..."
              rows={4}
              {...register('description', {
                required: 'Description is required',
                minLength: { value: 10, message: 'Description must be at least 10 characters' },
              })}
              className={`
                w-full px-4 py-2.5 rounded-xl bg-slate-800/60 border text-white text-sm placeholder:text-slate-500
                outline-none transition-all focus:ring-2 focus:ring-violet-500 focus:border-transparent
                ${errors.description ? 'border-red-500/70 focus:ring-red-500' : 'border-slate-700/60 hover:border-slate-600'}
              `}
            />
            {errors.description && (
              <p className="text-xs text-red-400 mt-0.5">
                ⚠ {errors.description.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormInput
              id="location"
              label="Location / Venue"
              type="text"
              placeholder="e.g. Room 404, Tech Park or Zoom link"
              register={register('location', {
                required: 'Location is required',
              })}
              error={errors.location}
            />

            <FormInput
              id="date"
              label="Event Date & Time"
              type="datetime-local"
              register={register('date', {
                required: 'Date is required',
                validate: (v) => new Date(v) > new Date() || 'Event date must be in the future',
              })}
              error={errors.date}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormInput
              id="capacity"
              label="Seat Capacity"
              type="number"
              min={1}
              register={register('capacity', {
                required: 'Capacity is required',
                min: { value: 1, message: 'Capacity must be at least 1' },
              })}
              error={errors.capacity}
            />

            <div className="flex flex-col gap-1.5">
              <label htmlFor="status" className="text-sm font-medium text-slate-300">
                Status
              </label>
              <select
                id="status"
                {...register('status')}
                className="w-full px-4 py-3 rounded-xl bg-slate-800/60 border border-slate-700/60 text-white text-sm outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent transition-all"
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
                <option value="cancelled">Cancelled</option>
                <option value="completed">Completed</option>
              </select>
            </div>
          </div>

          <FormInput
            id="image"
            label="Cover Image URL (Optional)"
            type="text"
            placeholder="https://images.unsplash.com/..."
            register={register('image', {
              pattern: {
                value: /^https?:\/\/.+/,
                message: 'Image must be a valid URL starting with http:// or https://',
              },
            })}
            error={errors.image}
          />

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl border border-slate-700 hover:bg-slate-800 text-slate-300 hover:text-white transition-all text-sm font-medium"
            >
              Cancel
            </button>
            <LoadingButton
              type="submit"
              isLoading={isSubmitting}
              className="w-auto px-6 py-2.5"
            >
              {isEdit ? 'Save Changes' : 'Create Event'}
            </LoadingButton>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EventFormModal;

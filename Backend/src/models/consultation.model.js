const mongoose = require('mongoose')

const consultationSchema = new mongoose.Schema({
    patient:{
        type: mongoose.Schema.Types.ObjectId,
        ref: "patient",
        required: true,
    },
    doctor:{
        type: mongoose.Schema.Types.ObjectId,
        ref: "user",
        default:null
    },
    paramedic:{
        type: mongoose.Schema.Types.ObjectId,
        ref: "user",
        required: true
    },
    symptoms:{
        type: String,
        required: true
    },
    vitals:{
        // Kept for reading legacy records; new referrals write systolic and diastolic instead
        bloodPressure: String,
        systolic: Number,
        diastolic: Number,
        respiratoryRate: Number,
        heartRate: Number,
        oxygenLevel: Number,
        temperature: Number,
        weight: Number
    },
    priority:{
        type: String,
        enum:[
            "Critical",
            "Urgent",
            "Routine"
        ],
        required: true
    },
    hospital:{
        type: String,
        required: true,
        trim: true
    },
    redFlags:{
        type: [String],
        default: []
    },
    status: {
        type: String,
        enum: [
            "Waiting",
            "Accepted",
            "Completed",
            "Cancelled"
        ],
        default: "Waiting"
    },
    isActive: {
    type: Boolean,
    default: true
    },
    diagnosis:{
        type: String,
    },
    prescription:{
        type: String,
    },
    doctorNotes:{
        type: String
    },
    followUp:{
        requested:{
            type: Boolean,
            default: false
        },
        dueDate:{
            type: String,
            trim: true
        },
        instruction:{
            type: String,
            trim: true
        },
        status:{
            type: String,
            enum: [
                "Open",
                "Done"
            ]
        },
        outcome:{
            result:{
                type: String,
                enum: [
                    "Better",
                    "Same",
                    "Worse",
                    "NeedsReferral"
                ]
            },
            note:{
                type: String,
                trim: true
            },
            recordedAt:{
                type: Date
            },
            recordedBy:{
                type: mongoose.Schema.Types.ObjectId,
                ref: "user"
            }
        }
    },
    createdBy:{
        type: mongoose.Schema.Types.ObjectId,
        ref: "user",
        required: true
    },
    assignedAt:{
        type: Date
    },
    startedAt:{
        type: Date
    },
    completedAt:{
        type: Date
    },
    cancelledAt:{
        type: Date
    },
    cancelledBy:{
        type: mongoose.Schema.Types.ObjectId,
        ref: "user"
    }
},{
    timestamps: true
})

consultationSchema.index({ status: 1, isActive: 1, doctor: 1, createdAt: 1 });
consultationSchema.index({ hospital: 1, status: 1 });
consultationSchema.index({ patient: 1, isActive: 1 });
consultationSchema.index({ doctor: 1, status: 1 });
consultationSchema.index({ paramedic: 1, createdAt: -1 });

const consultationModel = mongoose.model("consultation",consultationSchema)

module.exports = consultationModel
"""Public schema for the two locked model interfaces."""


def field(name, label, group, help_text, unit=None, bounds=None, options=None, integer=False):
    return {"name": name, "label": label, "group": group, "help": help_text, "unit": unit,
            "minimum": bounds[0] if bounds else None, "maximum": bounds[1] if bounds else None,
            "options": options, "integer": integer}


PROFILE = "Survey profile"
HABITS = "Lifestyle and mobility"
WELLBEING = "Health and sleep"
LIFESTYLE_FIELDS = [
    field("AgeCategory", "Age group", PROFILE, "Age bracket at the time of the survey."),
    field("Sex", "Recorded sex", PROFILE, "Sex category recorded in the survey."),
    field("BMI", "Body mass index", PROFILE, "Weight in kilograms divided by height in metres squared.", "kg/m²", (10, 100)),
    field("Smoking", "Smoking history", HABITS, "Have you smoked at least 100 cigarettes in your lifetime?"),
    field("AlcoholDrinking", "Heavy alcohol use", HABITS, "Average of more than 2 drinks per day for men or more than 1 for women."),
    field("PhysicalActivity", "Physical activity", HABITS, "Any physical activity or exercise outside your regular job in the past 30 days."),
    field("DiffWalking", "Difficulty walking", HABITS, "Serious difficulty walking or climbing stairs."),
    field("SleepTime", "Typical sleep duration", WELLBEING, "Hours of sleep in a 24-hour period.", "hours", (1, 24), integer=True),
    field("PhysicalHealth", "Poor physical health days", WELLBEING, "Number of days in the past 30 days when physical health was poor.", "days", (0, 30), integer=True),
    field("MentalHealth", "Poor mental health days", WELLBEING, "Number of days in the past 30 days when mental health was poor.", "days", (0, 30), integer=True),
    field("GenHealth", "General health", WELLBEING, "Your general health rating in the survey."),
]

BASIC = "Basic information"
URINE = "Urine examination"
LAB = "Blood and laboratory examination"
HISTORY = "Medical history"
OTHER = "Additional observations"
KIDNEY_FIELDS = [
    field("age", "Age", BASIC, "Age in completed years.", "years", (0, 120), integer=True),
    field("bp", "Blood pressure", BASIC, "Enter the single pressure value recorded for this measurement.", "mmHg", (30, 250), integer=True),
    field("sg", "Urine specific gravity", URINE, "Ratio of urine density to water, using a recorded dataset category.", options=[1.005, 1.010, 1.015, 1.020, 1.025]),
    field("al", "Urine albumin", URINE, "Semi-quantitative albumin grade from urine testing.", "grade", options=list(range(6))),
    field("su", "Urine sugar", URINE, "Semi-quantitative glucose grade from urine testing.", "grade", options=list(range(6))),
    field("rbc", "Urine red blood cells", URINE, "Red blood cell appearance as recorded on urine microscopy."),
    field("pc", "Urine pus cells", URINE, "Pus cell finding as recorded on urine microscopy."),
    field("pcc", "Urine pus cell clumps", URINE, "Whether pus cell clumps were observed in the urine sample."),
    field("ba", "Urine bacteria", URINE, "Whether bacteria were observed in the urine sample."),
    field("bgr", "Random blood glucose", LAB, "Blood glucose measured without requiring fasting.", "mg/dL", (10, 1000)),
    field("bu", "Blood urea", LAB, "Urea concentration measured in blood. Enter the blood urea value.", "mg/dL", (0, 500)),
    field("sc", "Serum creatinine", LAB, "Creatinine concentration measured in serum.", "mg/dL", (0, 100)),
    field("sod", "Serum sodium", LAB, "Sodium concentration measured in serum.", "mEq/L", (80, 200)),
    field("pot", "Serum potassium", LAB, "Potassium concentration measured in serum.", "mEq/L", (1, 15)),
    field("hemo", "Haemoglobin", LAB, "Haemoglobin concentration from the blood count.", "g/dL", (0, 25)),
    field("pcv", "Packed cell volume", LAB, "Percentage of whole blood occupied by red blood cells.", "%", (0, 75)),
    field("wc", "White blood cell count", LAB, "Number of white cells per cubic millimetre. Enter the full count.", "cells/mm³", (0, 100000), integer=True),
    field("rc", "Red blood cell count", LAB, "Red cell count in millions per cubic millimetre.", "million cells/mm³", (0, 12)),
    field("htn", "Hypertension", HISTORY, "Recorded history of hypertension."),
    field("dm", "Diabetes mellitus", HISTORY, "Recorded history of diabetes mellitus."),
    field("cad", "Coronary artery disease", HISTORY, "Recorded history of coronary artery disease."),
    field("appet", "Appetite", OTHER, "Appetite as recorded at assessment."),
    field("pe", "Pedal oedema", OTHER, "Whether swelling of the feet was recorded."),
    field("ane", "Anaemia", OTHER, "Whether anaemia was recorded."),
]

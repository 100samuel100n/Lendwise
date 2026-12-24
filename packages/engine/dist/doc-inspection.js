"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.inspectIdentityDocument = inspectIdentityDocument;
const dates_1 = require("./dates");
const mrz_1 = require("./mrz");
const text_match_1 = require("./text-match");
function inspectIdentityDocument(doc, declared, rules, today) {
    const checks = [];
    const add = (key, passed, severity, detail) => checks.push({ key, passed, severity: passed ? 'INFO' : severity, detail });
    add('type_accepted', rules.acceptedTypes.includes(doc.documentType), 'FAIL', `Document type ${doc.documentType} ${rules.acceptedTypes.includes(doc.documentType) ? 'is' : 'is not'} accepted for this market`);
    if (doc.expiryDate) {
        const remaining = (0, dates_1.daysBetween)(today, doc.expiryDate);
        add('not_expired', remaining >= 0, 'FAIL', remaining >= 0 ? `Valid for ${remaining} more days` : `Expired ${-remaining} days ago`);
        if (remaining >= 0)
            add('validity_window', remaining >= rules.minValidityDaysRemaining, 'REVIEW', `Remaining validity ${remaining}d (minimum ${rules.minValidityDaysRemaining}d)`);
    }
    else
        add('expiry_present', false, 'REVIEW', 'No expiry date extracted');
    let sim;
    if (doc.extractedFirstName && doc.extractedLastName) {
        sim = (0, text_match_1.nameSimilarity)(`${doc.extractedFirstName} ${doc.extractedLastName}`, `${declared.firstName} ${declared.lastName}`);
        add('name_match', sim >= rules.minNameSimilarity, sim >= 0.7 ? 'REVIEW' : 'FAIL', `Name similarity ${(sim * 100).toFixed(0)}%`);
    }
    else
        add('name_extracted', false, 'REVIEW', 'Name could not be extracted');
    let dobOk;
    if (doc.extractedDateOfBirth) {
        dobOk = doc.extractedDateOfBirth === declared.dateOfBirth;
        add('dob_match', dobOk, 'FAIL', dobOk ? 'Date of birth matches' : 'Date of birth differs from declared');
    }
    else
        add('dob_extracted', false, 'REVIEW', 'Date of birth could not be extracted');
    const age = Math.floor((0, dates_1.daysBetween)(declared.dateOfBirth, today) / 365.2425);
    add('minimum_age', age >= rules.minAgeYears, 'FAIL', `Declared age ${age} (minimum ${rules.minAgeYears})`);
    if (doc.mrzLines) {
        const mrz = (0, mrz_1.parseMrz)(doc.mrzLines);
        if (!mrz)
            add('mrz_parse', false, 'REVIEW', 'MRZ present but unreadable');
        else {
            add('mrz_checksums', mrz.valid, 'FAIL', mrz.valid ? 'All MRZ check digits valid' : `MRZ check digits invalid: ${Object.entries(mrz.checks).filter(([, v]) => !v).map(([k]) => k).join(', ')}`);
            if (doc.extractedDateOfBirth && mrz.dateOfBirth)
                add('mrz_vs_visual_dob', mrz.dateOfBirth === doc.extractedDateOfBirth, 'FAIL', 'MRZ date of birth vs visual zone');
            if (doc.expiryDate && mrz.expiryDate)
                add('mrz_vs_visual_expiry', mrz.expiryDate === doc.expiryDate, 'FAIL', 'MRZ expiry vs visual zone');
            if (doc.extractedLastName)
                add('mrz_vs_visual_surname', (0, text_match_1.nameSimilarity)(mrz.surname, doc.extractedLastName) >= 0.9, 'REVIEW', 'MRZ surname vs visual zone');
        }
    }
    if (doc.editingSoftwareTraceDetected)
        add('no_edit_traces', false, 'REVIEW', 'Image metadata indicates editing software');
    if (doc.fileMimeMatchesExtension === false)
        add('mime_consistent', false, 'FAIL', 'File content type does not match its extension');
    if (doc.imageQuality) {
        if (doc.imageQuality.glareDetected)
            add('no_glare', false, 'REVIEW', 'Glare obscures part of the document');
        if (doc.imageQuality.cornersVisible === false)
            add('corners_visible', false, 'REVIEW', 'Document corners not fully visible');
        if ((doc.imageQuality.blurScore ?? 1) < 0.3)
            add('sharp_enough', false, 'REVIEW', 'Image too blurry');
    }
    const result = checks.some((c) => !c.passed && c.severity === 'FAIL') ? 'FAIL' : checks.some((c) => !c.passed) ? 'REVIEW' : 'PASS';
    return { result, authoritative: false, checks, nameSimilarity: sim, dobMatches: dobOk };
}
//# sourceMappingURL=doc-inspection.js.map
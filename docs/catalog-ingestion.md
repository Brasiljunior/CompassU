# CompassU catalog ingestion contract

Use the institution's academic catalog, not its existing semester maps. Record the exact program, concentration, credential, catalog year and source URL. Resolve electives against the official approved lists and verify all prerequisites and corequisites against course descriptions. Do not interpret missing dependency information as no dependencies.

Each reviewed JSON record contains:
- institutionId, institutionName, programId, programName, degree, catalogYear, pathwayKey
- sourceUrl, verifiedAt, status ("verified" only after review)
- totalCredits
- courses: array of {code,title,credits,prerequisites:[],corequisites:[],priority}
- optional source references per course and program notes

Use prepareCatalogCurriculum to normalize and validate records and evaluate both study paces. A failed full-time plan must not be published; a failed part-time plan must be disclosed. Complex elective rules, seasonal offerings, admission gates, repeated courses and alternative prerequisites require explicit review and are not automatically resolved by the current engine.

Store the normalized curriculum in academic_roadmaps.curriculum, matching institution_id, program_id, catalog_year and pathway_key. Publish only after verifying the institution/program mapping and source. Never upload synthetic fixtures as actual institutional curricula. Test database only until production release is separately approved.

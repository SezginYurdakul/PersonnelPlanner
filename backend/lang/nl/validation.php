<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Validation Language Lines
    |--------------------------------------------------------------------------
    |
    | The following language lines contain the default error messages used by
    | the validator class. Some of these rules have multiple versions such
    | as the size rules. Feel free to tweak each of these messages here.
    |
    */

    'accepted' => ':attribute moet worden geaccepteerd.',
    'accepted_if' => ':attribute moet worden geaccepteerd als :other :value is.',
    'active_url' => ':attribute moet een geldige URL zijn.',
    'after' => ':attribute moet een datum na :date zijn.',
    'after_or_equal' => ':attribute moet een datum op of na :date zijn.',
    'alpha' => ':attribute mag alleen letters bevatten.',
    'alpha_dash' => ':attribute mag alleen letters, cijfers, streepjes en underscores bevatten.',
    'alpha_num' => ':attribute mag alleen letters en cijfers bevatten.',
    'any_of' => ':attribute is ongeldig.',
    'array' => ':attribute moet een lijst zijn.',
    'array_keys' => ':attribute mag alleen de volgende sleutels bevatten: :values.',
    'ascii' => ':attribute mag alleen alfanumerieke tekens en symbolen van één byte bevatten.',
    'base64' => ':attribute moet een geldige Base64-tekst zijn.',
    'before' => ':attribute moet een datum vóór :date zijn.',
    'before_or_equal' => ':attribute moet een datum op of vóór :date zijn.',
    'between' => [
        'array' => ':attribute moet tussen :min en :max items bevatten.',
        'file' => ':attribute moet tussen :min en :max kilobytes zijn.',
        'numeric' => ':attribute moet tussen :min en :max liggen.',
        'string' => ':attribute moet tussen :min en :max tekens lang zijn.',
    ],
    'boolean' => ':attribute moet waar of onwaar zijn.',
    'can' => ':attribute bevat een niet-toegestane waarde.',
    'confirmed' => 'De bevestiging van :attribute komt niet overeen.',
    'contains' => ':attribute mist een verplichte waarde.',
    'current_password' => 'Het wachtwoord is onjuist.',
    'date' => ':attribute moet een geldige datum zijn.',
    'date_equals' => ':attribute moet een datum gelijk aan :date zijn.',
    'date_format' => ':attribute moet overeenkomen met het formaat :format.',
    'decimal' => ':attribute moet :decimal decimalen hebben.',
    'declined' => ':attribute moet worden geweigerd.',
    'declined_if' => ':attribute moet worden geweigerd als :other :value is.',
    'different' => ':attribute en :other moeten verschillend zijn.',
    'digits' => ':attribute moet uit :digits cijfers bestaan.',
    'digits_between' => ':attribute moet tussen :min en :max cijfers bevatten.',
    'dimensions' => ':attribute heeft ongeldige afbeeldingsafmetingen.',
    'distinct' => ':attribute bevat een dubbele waarde.',
    'doesnt_contain' => ':attribute mag geen van de volgende bevatten: :values.',
    'doesnt_end_with' => ':attribute mag niet eindigen op een van de volgende: :values.',
    'doesnt_start_with' => ':attribute mag niet beginnen met een van de volgende: :values.',
    'email' => ':attribute moet een geldig e-mailadres zijn.',
    'encoding' => ':attribute moet gecodeerd zijn in :encoding.',
    'ends_with' => ':attribute moet eindigen op een van de volgende: :values.',
    'enum' => 'De gekozen :attribute is ongeldig.',
    'exists' => 'De gekozen :attribute is ongeldig.',
    'extensions' => ':attribute moet een van de volgende extensies hebben: :values.',
    'file' => ':attribute moet een bestand zijn.',
    'filled' => ':attribute moet een waarde hebben.',
    'gt' => [
        'array' => ':attribute moet meer dan :value items bevatten.',
        'file' => ':attribute moet groter zijn dan :value kilobytes.',
        'numeric' => ':attribute moet groter zijn dan :value.',
        'string' => ':attribute moet meer dan :value tekens bevatten.',
    ],
    'gte' => [
        'array' => ':attribute moet :value items of meer bevatten.',
        'file' => ':attribute moet minstens :value kilobytes zijn.',
        'numeric' => ':attribute moet groter dan of gelijk aan :value zijn.',
        'string' => ':attribute moet minstens :value tekens bevatten.',
    ],
    'hex_color' => ':attribute moet een geldige hexadecimale kleur zijn.',
    'image' => ':attribute moet een afbeelding zijn.',
    'in' => 'De gekozen :attribute is ongeldig.',
    'in_array' => ':attribute moet voorkomen in :other.',
    'in_array_keys' => ':attribute moet minstens een van de volgende sleutels bevatten: :values.',
    'integer' => ':attribute moet een geheel getal zijn.',
    'ip' => ':attribute moet een geldig IP-adres zijn.',
    'ipv4' => ':attribute moet een geldig IPv4-adres zijn.',
    'ipv6' => ':attribute moet een geldig IPv6-adres zijn.',
    'json' => ':attribute moet een geldige JSON-tekst zijn.',
    'list' => ':attribute moet een lijst zijn.',
    'lowercase' => ':attribute moet in kleine letters zijn.',
    'lt' => [
        'array' => ':attribute moet minder dan :value items bevatten.',
        'file' => ':attribute moet kleiner zijn dan :value kilobytes.',
        'numeric' => ':attribute moet kleiner zijn dan :value.',
        'string' => ':attribute moet minder dan :value tekens bevatten.',
    ],
    'lte' => [
        'array' => ':attribute mag niet meer dan :value items bevatten.',
        'file' => ':attribute mag hoogstens :value kilobytes zijn.',
        'numeric' => ':attribute moet kleiner dan of gelijk aan :value zijn.',
        'string' => ':attribute mag hoogstens :value tekens bevatten.',
    ],
    'mac_address' => ':attribute moet een geldig MAC-adres zijn.',
    'max' => [
        'array' => ':attribute mag niet meer dan :max items bevatten.',
        'file' => ':attribute mag niet groter zijn dan :max kilobytes.',
        'numeric' => ':attribute mag niet groter zijn dan :max.',
        'string' => ':attribute mag niet meer dan :max tekens bevatten.',
    ],
    'max_digits' => ':attribute mag niet meer dan :max cijfers bevatten.',
    'mimes' => ':attribute moet een bestand zijn van het type: :values.',
    'mimetypes' => ':attribute moet een bestand zijn van het type: :values.',
    'min' => [
        'array' => ':attribute moet minstens :min items bevatten.',
        'file' => ':attribute moet minstens :min kilobytes zijn.',
        'numeric' => ':attribute moet minstens :min zijn.',
        'string' => ':attribute moet minstens :min tekens bevatten.',
    ],
    'min_digits' => ':attribute moet minstens :min cijfers bevatten.',
    'missing' => ':attribute moet ontbreken.',
    'missing_if' => ':attribute moet ontbreken als :other :value is.',
    'missing_unless' => ':attribute moet ontbreken tenzij :other :value is.',
    'missing_with' => ':attribute moet ontbreken als :values aanwezig is.',
    'missing_with_all' => ':attribute moet ontbreken als :values aanwezig zijn.',
    'multiple_of' => ':attribute moet een veelvoud van :value zijn.',
    'not_in' => 'De gekozen :attribute is ongeldig.',
    'not_regex' => 'Het formaat van :attribute is ongeldig.',
    'numeric' => ':attribute moet een getal zijn.',
    'password' => [
        'letters' => ':attribute moet minstens één letter bevatten.',
        'mixed' => ':attribute moet minstens één hoofdletter en één kleine letter bevatten.',
        'numbers' => ':attribute moet minstens één cijfer bevatten.',
        'symbols' => ':attribute moet minstens één symbool bevatten.',
        'uncompromised' => 'Het opgegeven :attribute komt voor in een datalek. Kies een ander :attribute.',
    ],
    'present' => ':attribute moet aanwezig zijn.',
    'present_if' => ':attribute moet aanwezig zijn als :other :value is.',
    'present_unless' => ':attribute moet aanwezig zijn tenzij :other :value is.',
    'present_with' => ':attribute moet aanwezig zijn als :values aanwezig is.',
    'present_with_all' => ':attribute moet aanwezig zijn als :values aanwezig zijn.',
    'prohibited' => ':attribute is niet toegestaan.',
    'prohibited_if' => ':attribute is niet toegestaan als :other :value is.',
    'prohibited_if_accepted' => ':attribute is niet toegestaan als :other is geaccepteerd.',
    'prohibited_if_declined' => ':attribute is niet toegestaan als :other is geweigerd.',
    'prohibited_unless' => ':attribute is niet toegestaan tenzij :other in :values voorkomt.',
    'prohibits' => ':attribute verbiedt dat :other aanwezig is.',
    'regex' => 'Het formaat van :attribute is ongeldig.',
    'required' => ':attribute is verplicht.',
    'required_array_keys' => ':attribute moet waarden bevatten voor: :values.',
    'required_if' => ':attribute is verplicht als :other :value is.',
    'required_if_accepted' => ':attribute is verplicht als :other is geaccepteerd.',
    'required_if_declined' => ':attribute is verplicht als :other is geweigerd.',
    'required_unless' => ':attribute is verplicht tenzij :other in :values voorkomt.',
    'required_with' => ':attribute is verplicht als :values aanwezig is.',
    'required_with_all' => ':attribute is verplicht als :values aanwezig zijn.',
    'required_without' => ':attribute is verplicht als :values niet aanwezig is.',
    'required_without_all' => ':attribute is verplicht als geen van :values aanwezig is.',
    'same' => ':attribute en :other moeten overeenkomen.',
    'size' => [
        'array' => ':attribute moet :size items bevatten.',
        'file' => ':attribute moet :size kilobytes zijn.',
        'numeric' => ':attribute moet :size zijn.',
        'string' => ':attribute moet :size tekens bevatten.',
    ],
    'starts_with' => ':attribute moet beginnen met een van de volgende: :values.',
    'string' => ':attribute moet een tekst zijn.',
    'timezone' => ':attribute moet een geldige tijdzone zijn.',
    'unique' => ':attribute is al in gebruik.',
    'uploaded' => 'Het uploaden van :attribute is mislukt.',
    'uppercase' => ':attribute moet in hoofdletters zijn.',
    'url' => ':attribute moet een geldige URL zijn.',
    'ulid' => ':attribute moet een geldige ULID zijn.',
    'uuid' => ':attribute moet een geldige UUID zijn.',

    /*
    |--------------------------------------------------------------------------
    | Custom Validation Language Lines
    |--------------------------------------------------------------------------
    |
    | Here you may specify custom validation messages for attributes using the
    | convention "attribute.rule" to name the lines. This makes it quick to
    | specify a specific custom language line for a given attribute rule.
    |
    */

    'custom' => [
        'attribute-name' => [
            'rule-name' => 'custom-message',
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | Custom Validation Attributes
    |--------------------------------------------------------------------------
    |
    | The following language lines are used to swap our attribute placeholder
    | with something more reader friendly such as "E-Mail Address" instead
    | of "email". This simply helps us make our message more expressive.
    |
    */

    'attributes' => [
        'name' => 'naam',
        'first_name' => 'voornaam',
        'last_name' => 'achternaam',
        'email' => 'e-mailadres',
        'phone' => 'telefoonnummer',
        'password' => 'wachtwoord',
        'locale' => 'taal',
        'start_date' => 'begindatum',
        'end_date' => 'einddatum',
        'reason' => 'reden',
        'note' => 'notitie',
        'notes' => 'notities',
        'label' => 'label',
        'code' => 'code',
        'hourly_rate' => 'uurloon',
        'monthly_salary' => 'maandsalaris',
        'contracted_hours_per_week' => 'contracturen per week',
        'max_weekly_hours' => 'max. uren per week',
        'min_weekly_hours' => 'min. uren per week',
        'start_time' => 'begintijd',
        'end_time' => 'eindtijd',
        'starts_at' => 'begintijd',
        'ends_at' => 'eindtijd',
        'work_date' => 'werkdatum',
        'delay_minutes' => 'vertraging (minuten)',
        'file' => 'bestand',
        'surcharge_percentage' => 'toeslagpercentage',
        'days_of_week' => 'dagen',
        'contact_email' => 'contact-e-mail',
        'contact_phone' => 'contacttelefoon',
        'week_start_date' => 'begin van de week',
    ],

];

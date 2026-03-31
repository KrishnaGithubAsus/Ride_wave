'use client';
import { useState, useEffect, useRef, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import styles from './LocationAutocomplete.module.css';

// Famous Indian landmarks - colleges, landmarks, chowks, roads
const LANDMARKS = [
    // DELHI NCR
    { id: 'lm-1', name: 'Connaught Place', area: 'Central Delhi', type: 'landmark', city_hint: 'New Delhi' },
    { id: 'lm-2', name: 'India Gate', area: 'New Delhi', type: 'landmark', city_hint: 'New Delhi' },
    { id: 'lm-3', name: 'Rajiv Chowk Metro', area: 'New Delhi', type: 'chowk', city_hint: 'New Delhi' },
    { id: 'lm-4', name: 'Chandni Chowk', area: 'Old Delhi', type: 'chowk', city_hint: 'Delhi' },
    { id: 'lm-5', name: 'Nehru Place', area: 'South Delhi', type: 'landmark', city_hint: 'Delhi' },
    { id: 'lm-6', name: 'Lajpat Nagar', area: 'South Delhi', type: 'locality', city_hint: 'Delhi' },
    { id: 'lm-7', name: 'Karol Bagh', area: 'Central Delhi', type: 'locality', city_hint: 'Delhi' },
    { id: 'lm-8', name: 'Dwarka Sector 21', area: 'Dwarka, Delhi', type: 'locality', city_hint: 'Delhi' },
    { id: 'lm-9', name: 'Vasant Kunj', area: 'South West Delhi', type: 'locality', city_hint: 'Delhi' },
    { id: 'lm-10', name: 'Saket', area: 'South Delhi', type: 'locality', city_hint: 'Delhi' },
    { id: 'lm-11', name: 'Rohini', area: 'North West Delhi', type: 'locality', city_hint: 'Delhi' },
    { id: 'lm-12', name: 'Pitampura', area: 'North West Delhi', type: 'locality', city_hint: 'Delhi' },
    { id: 'lm-13', name: 'Janakpuri', area: 'West Delhi', type: 'locality', city_hint: 'Delhi' },
    { id: 'lm-14', name: 'Dilshad Garden', area: 'East Delhi', type: 'locality', city_hint: 'Delhi' },
    { id: 'lm-15', name: 'Preet Vihar', area: 'East Delhi', type: 'locality', city_hint: 'Delhi' },
    { id: 'lm-16', name: 'GTB Nagar', area: 'North Delhi', type: 'locality', city_hint: 'Delhi' },
    { id: 'lm-17', name: 'Delhi University North Campus', area: 'North Delhi', type: 'college', city_hint: 'Delhi' },
    { id: 'lm-18', name: 'IIT Delhi', area: 'Hauz Khas, Delhi', type: 'college', city_hint: 'Delhi' },
    { id: 'lm-19', name: 'AIIMS Delhi', area: 'Ansari Nagar, Delhi', type: 'landmark', city_hint: 'Delhi' },
    { id: 'lm-20', name: 'Red Fort', area: 'Old Delhi', type: 'landmark', city_hint: 'Delhi' },
    { id: 'lm-21', name: 'Qutub Minar', area: 'Mehrauli, Delhi', type: 'landmark', city_hint: 'Delhi' },
    { id: 'lm-22', name: 'New Delhi Railway Station', area: 'New Delhi', type: 'landmark', city_hint: 'New Delhi' },
    { id: 'lm-23', name: 'Hazrat Nizamuddin Station', area: 'South Delhi', type: 'landmark', city_hint: 'Delhi' },
    { id: 'lm-24', name: 'Indira Gandhi International Airport', area: 'Delhi', type: 'airport', city_hint: 'New Delhi' },
    // GHAZIABAD
    { id: 'lm-25', name: 'ABES Engineering College', area: 'NH-58, Ghaziabad', type: 'college', city_hint: 'Ghaziabad' },
    { id: 'lm-26', name: 'Raj Nagar Extension', area: 'Ghaziabad', type: 'locality', city_hint: 'Ghaziabad' },
    { id: 'lm-27', name: 'Vaishali', area: 'Ghaziabad', type: 'locality', city_hint: 'Ghaziabad' },
    { id: 'lm-28', name: 'Indirapuram', area: 'Ghaziabad', type: 'locality', city_hint: 'Ghaziabad' },
    { id: 'lm-29', name: 'Vijay Nagar Chowk', area: 'Ghaziabad', type: 'chowk', city_hint: 'Ghaziabad' },
    { id: 'lm-30', name: 'Kaushambi', area: 'Ghaziabad', type: 'locality', city_hint: 'Ghaziabad' },
    { id: 'lm-31', name: 'Crossings Republik', area: 'Ghaziabad', type: 'locality', city_hint: 'Ghaziabad' },
    { id: 'lm-32', name: 'Ghaziabad Bus Stand', area: 'Ghaziabad', type: 'landmark', city_hint: 'Ghaziabad' },
    { id: 'lm-33', name: 'Ghaziabad Railway Station', area: 'Ghaziabad', type: 'landmark', city_hint: 'Ghaziabad' },
    { id: 'lm-34', name: 'Lal Kuan Chowk', area: 'Ghaziabad', type: 'chowk', city_hint: 'Ghaziabad' },
    { id: 'lm-35', name: 'Dasna', area: 'Ghaziabad', type: 'locality', city_hint: 'Ghaziabad' },
    { id: 'lm-36', name: 'Muradnagar', area: 'Ghaziabad', type: 'locality', city_hint: 'Ghaziabad' },
    // GBZ / Govindpuram
    { id: 'lm-230b', name: 'GBZ Govindpuram', area: 'GB Nagar, Ghaziabad', type: 'locality', city_hint: 'Ghaziabad' },
    { id: 'lm-230c', name: 'Govindpuram Chowk', area: 'Ghaziabad', type: 'chowk', city_hint: 'Ghaziabad' },
    { id: 'lm-230c2', name: 'Govindpuram Sector 1', area: 'Ghaziabad', type: 'locality', city_hint: 'Ghaziabad' },
    { id: 'lm-230c3', name: 'Govindpuram Sector 4', area: 'Ghaziabad', type: 'locality', city_hint: 'Ghaziabad' },
    // Chowks
    { id: 'lm-230d', name: 'Arthala Chowk', area: 'NH-9, Ghaziabad', type: 'chowk', city_hint: 'Ghaziabad' },
    { id: 'lm-230e', name: 'Hapur Chowk', area: 'Ghaziabad', type: 'chowk', city_hint: 'Ghaziabad' },
    { id: 'lm-230e2', name: 'Mohan Nagar Chowk', area: 'Ghaziabad', type: 'chowk', city_hint: 'Ghaziabad' },
    { id: 'lm-230e3', name: 'Mahalaxmi Chowk', area: 'Raj Nagar, Ghaziabad', type: 'chowk', city_hint: 'Ghaziabad' },
    { id: 'lm-230e4', name: 'Bhopura Chowk', area: 'NH-9, Ghaziabad', type: 'chowk', city_hint: 'Ghaziabad' },
    // NH-9 / NH-58 Road Points
    { id: 'lm-231a', name: 'NH-9 Ghaziabad', area: 'Ghaziabad', type: 'road', city_hint: 'Ghaziabad' },
    { id: 'lm-231b', name: 'NH-58 Ghaziabad', area: 'Near ABES, Ghaziabad', type: 'road', city_hint: 'Ghaziabad' },
    { id: 'lm-231c', name: 'Bypass Road Ghaziabad', area: 'Ghaziabad', type: 'road', city_hint: 'Ghaziabad' },
    { id: 'lm-231d', name: 'GT Road Ghaziabad', area: 'Ghaziabad', type: 'road', city_hint: 'Ghaziabad' },
    { id: 'lm-231e', name: 'Meerut Road Ghaziabad', area: 'Ghaziabad', type: 'road', city_hint: 'Ghaziabad' },
    // ABES - Detailed
    { id: 'lm-230h', name: 'ABES Engineering College', area: 'Site 4, Sahibabad Industrial Area, Ghaziabad', type: 'college', city_hint: 'Ghaziabad' },
    { id: 'lm-230h2', name: 'ABES EC Main Gate', area: 'NH-9 / NH-58, Ghaziabad', type: 'college', city_hint: 'Ghaziabad' },
    { id: 'lm-230h3', name: 'ABES EC Rear Gate', area: 'Sahibabad, Ghaziabad', type: 'college', city_hint: 'Ghaziabad' },
    { id: 'lm-230i', name: 'ABES-IT Gate', area: 'Ghaziabad', type: 'college', city_hint: 'Ghaziabad' },
    // Other Colleges - Ghaziabad
    { id: 'lm-232a', name: 'IMS Ghaziabad', area: 'Adhyatmik Nagar, Ghaziabad', type: 'college', city_hint: 'Ghaziabad' },
    { id: 'lm-232b', name: 'Raj Kumar Goel Engineering College', area: 'Ghaziabad', type: 'college', city_hint: 'Ghaziabad' },
    { id: 'lm-232c', name: 'KIET Group of Institutions', area: 'Ghaziabad', type: 'college', city_hint: 'Ghaziabad' },
    { id: 'lm-232d', name: 'Galgotias University', area: 'Greater Noida', type: 'college', city_hint: 'Greater Noida' },
    { id: 'lm-232e', name: 'Sharda University', area: 'Greater Noida', type: 'college', city_hint: 'Greater Noida' },
    { id: 'lm-232f', name: 'Bennett University', area: 'Greater Noida', type: 'college', city_hint: 'Greater Noida' },
    { id: 'lm-232g', name: 'Gitarattan University', area: 'Rohini, Delhi', type: 'college', city_hint: 'Delhi' },
    // Ghaziabad Localities
    { id: 'lm-230f', name: 'Pilkhuwa', area: 'Hapur district', type: 'locality', city_hint: 'Ghaziabad' },
    { id: 'lm-230g', name: 'Modi Nagar', area: 'Ghaziabad', type: 'locality', city_hint: 'Ghaziabad' },
    { id: 'lm-230j', name: 'Crossing Republik Sector 1', area: 'Crossing Republik, Ghaziabad', type: 'locality', city_hint: 'Ghaziabad' },
    { id: 'lm-230k', name: 'Crossing Republik Main Gate', area: 'Ghaziabad', type: 'landmark', city_hint: 'Ghaziabad' },
    { id: 'lm-230l', name: 'Wave City', area: 'NH-9, Ghaziabad', type: 'locality', city_hint: 'Ghaziabad' },
    { id: 'lm-230m', name: 'Tronica City', area: 'Loni, Ghaziabad', type: 'locality', city_hint: 'Ghaziabad' },
    { id: 'lm-230n', name: 'Loni', area: 'Ghaziabad', type: 'locality', city_hint: 'Ghaziabad' },
    { id: 'lm-230o', name: 'Sihani Gate', area: 'Ghaziabad', type: 'landmark', city_hint: 'Ghaziabad' },
    { id: 'lm-230p', name: 'Nandgram', area: 'Ghaziabad', type: 'locality', city_hint: 'Ghaziabad' },
    { id: 'lm-230q', name: 'Pratap Vihar', area: 'Ghaziabad', type: 'locality', city_hint: 'Ghaziabad' },
    { id: 'lm-230r', name: 'Nehru Nagar Ghaziabad', area: 'Ghaziabad', type: 'locality', city_hint: 'Ghaziabad' },
    { id: 'lm-230s', name: 'RDC Raj Nagar', area: 'Ghaziabad', type: 'locality', city_hint: 'Ghaziabad' },
    { id: 'lm-230s2', name: 'Raj Nagar Extension', area: 'Ghaziabad', type: 'locality', city_hint: 'Ghaziabad' },
    { id: 'lm-230t', name: 'Hindon Air Force Station', area: 'Ghaziabad', type: 'landmark', city_hint: 'Ghaziabad' },
    { id: 'lm-230u', name: 'Sahibabad Station', area: 'Ghaziabad', type: 'landmark', city_hint: 'Ghaziabad' },
    { id: 'lm-230v', name: 'Ankur Vihar', area: 'Ghaziabad', type: 'locality', city_hint: 'Ghaziabad' },
    { id: 'lm-230v2', name: 'Indirapuram', area: 'Ghaziabad', type: 'locality', city_hint: 'Ghaziabad' },
    { id: 'lm-230v3', name: 'Kaushambi', area: 'Ghaziabad', type: 'locality', city_hint: 'Ghaziabad' },
    { id: 'lm-230v4', name: 'Vaishali Ghaziabad', area: 'Ghaziabad', type: 'locality', city_hint: 'Ghaziabad' },
    { id: 'lm-230v5', name: 'Vasundhara Ghaziabad', area: 'Ghaziabad', type: 'locality', city_hint: 'Ghaziabad' },
    { id: 'lm-230v6', name: 'Mohan Nagar', area: 'Ghaziabad', type: 'locality', city_hint: 'Ghaziabad' },
    { id: 'lm-230v7', name: 'Sanjay Nagar', area: 'Ghaziabad', type: 'locality', city_hint: 'Ghaziabad' },
    { id: 'lm-230v8', name: 'Kavi Nagar', area: 'Ghaziabad', type: 'locality', city_hint: 'Ghaziabad' },
    { id: 'lm-230v9', name: 'Shyam Nagar Ghaziabad', area: 'Ghaziabad', type: 'locality', city_hint: 'Ghaziabad' },
    { id: 'lm-230v10', name: 'Raksha Vihar', area: 'Ghaziabad', type: 'locality', city_hint: 'Ghaziabad' },
    { id: 'lm-230v11', name: 'Surya Nagar', area: 'Ghaziabad', type: 'locality', city_hint: 'Ghaziabad' },
    { id: 'lm-230v12', name: 'Vijay Nagar Ghaziabad', area: 'Ghaziabad', type: 'locality', city_hint: 'Ghaziabad' },
    { id: 'lm-230v13', name: 'Kavinagar Industrial Area', area: 'Ghaziabad', type: 'locality', city_hint: 'Ghaziabad' },
    // Hapur
    { id: 'lm-230w', name: 'Hapur Bus Stand', area: 'Hapur', type: 'landmark', city_hint: 'Hapur' },
    { id: 'lm-230x', name: 'Hapur Railway Station', area: 'Hapur', type: 'landmark', city_hint: 'Hapur' },
    { id: 'lm-230x2', name: 'Hapur City', area: 'Hapur district', type: 'locality', city_hint: 'Hapur' },
    // NOIDA & GREATER NOIDA
    { id: 'lm-37', name: 'Sector 18 Noida', area: 'Noida', type: 'locality', city_hint: 'Noida' },
    { id: 'lm-38', name: 'Amity University Noida', area: 'Noida', type: 'college', city_hint: 'Noida' },
    { id: 'lm-39', name: 'DLF Mall of India', area: 'Sector 18, Noida', type: 'landmark', city_hint: 'Noida' },
    { id: 'lm-40', name: 'Sector 62 Noida', area: 'Noida', type: 'locality', city_hint: 'Noida' },
    { id: 'lm-41', name: 'Noida Sector 137', area: 'Noida Expressway', type: 'locality', city_hint: 'Noida' },
    { id: 'lm-42', name: 'Greater Noida West', area: 'Greater Noida', type: 'locality', city_hint: 'Greater Noida' },
    { id: 'lm-43', name: 'Pari Chowk', area: 'Greater Noida', type: 'chowk', city_hint: 'Greater Noida' },
    { id: 'lm-44', name: 'Knowledge Park Greater Noida', area: 'Greater Noida', type: 'locality', city_hint: 'Greater Noida' },
    // AGRA
    { id: 'lm-45', name: 'Taj Mahal', area: 'Agra', type: 'landmark', city_hint: 'Agra' },
    { id: 'lm-46', name: 'Agra Fort', area: 'Agra', type: 'landmark', city_hint: 'Agra' },
    { id: 'lm-47', name: 'Agra Cantt Railway Station', area: 'Agra', type: 'landmark', city_hint: 'Agra' },
    { id: 'lm-48', name: 'Sikandra', area: 'Agra', type: 'landmark', city_hint: 'Agra' },
    { id: 'lm-49', name: 'Bodla', area: 'Agra', type: 'locality', city_hint: 'Agra' },
    // MATHURA & VRINDAVAN
    { id: 'lm-50', name: 'Mathura Junction', area: 'Mathura', type: 'landmark', city_hint: 'Mathura' },
    { id: 'lm-51', name: 'Vrindavan Dham', area: 'Mathura', type: 'landmark', city_hint: 'Mathura' },
    { id: 'lm-52', name: 'Krishna Janmabhoomi', area: 'Mathura', type: 'landmark', city_hint: 'Mathura' },
    // ALIGARH
    { id: 'lm-53', name: 'Aligarh Muslim University', area: 'Aligarh', type: 'college', city_hint: 'Aligarh' },
    { id: 'lm-54', name: 'Aligarh Railway Station', area: 'Aligarh', type: 'landmark', city_hint: 'Aligarh' },
    { id: 'lm-55', name: 'Ramghat Road Aligarh', area: 'Aligarh', type: 'road', city_hint: 'Aligarh' },
    // LUCKNOW
    { id: 'lm-56', name: 'Hazratganj', area: 'Lucknow', type: 'locality', city_hint: 'Lucknow' },
    { id: 'lm-57', name: 'Gomti Nagar', area: 'Lucknow', type: 'locality', city_hint: 'Lucknow' },
    { id: 'lm-58', name: 'BBAU Lucknow', area: 'Lucknow', type: 'college', city_hint: 'Lucknow' },
    { id: 'lm-59', name: 'Charbagh', area: 'Lucknow', type: 'landmark', city_hint: 'Lucknow' },
    { id: 'lm-60', name: 'Lucknow Railway Station', area: 'Lucknow', type: 'landmark', city_hint: 'Lucknow' },
    { id: 'lm-61', name: 'Alambagh', area: 'Lucknow', type: 'locality', city_hint: 'Lucknow' },
    { id: 'lm-62', name: 'Amausi Airport', area: 'Lucknow', type: 'airport', city_hint: 'Lucknow' },
    { id: 'lm-63', name: 'Indira Nagar Lucknow', area: 'Lucknow', type: 'locality', city_hint: 'Lucknow' },
    { id: 'lm-64', name: 'Aminabad', area: 'Lucknow', type: 'locality', city_hint: 'Lucknow' },
    // KANPUR
    { id: 'lm-65', name: 'IIT Kanpur', area: 'Kanpur', type: 'college', city_hint: 'Kanpur' },
    { id: 'lm-66', name: 'Kanpur Central Railway Station', area: 'Kanpur', type: 'landmark', city_hint: 'Kanpur' },
    { id: 'lm-67', name: 'Kalyanpur Kanpur', area: 'Kanpur', type: 'locality', city_hint: 'Kanpur' },
    { id: 'lm-68', name: 'Govind Nagar Kanpur', area: 'Kanpur', type: 'locality', city_hint: 'Kanpur' },
    // VARANASI
    { id: 'lm-69', name: 'Kashi Vishwanath Temple', area: 'Varanasi', type: 'landmark', city_hint: 'Varanasi' },
    { id: 'lm-70', name: 'Varanasi Junction', area: 'Varanasi', type: 'landmark', city_hint: 'Varanasi' },
    { id: 'lm-71', name: 'BHU Varanasi', area: 'Varanasi', type: 'college', city_hint: 'Varanasi' },
    { id: 'lm-72', name: 'Dasaswamedh Ghat', area: 'Varanasi', type: 'landmark', city_hint: 'Varanasi' },
    // PRAYAGRAJ
    { id: 'lm-73', name: 'Triveni Sangam', area: 'Prayagraj', type: 'landmark', city_hint: 'Prayagraj' },
    { id: 'lm-74', name: 'Allahabad University', area: 'Prayagraj', type: 'college', city_hint: 'Prayagraj' },
    { id: 'lm-75', name: 'Prayagraj Junction', area: 'Prayagraj', type: 'landmark', city_hint: 'Prayagraj' },
    { id: 'lm-76', name: 'Civil Lines Prayagraj', area: 'Prayagraj', type: 'locality', city_hint: 'Prayagraj' },
    // MEERUT
    { id: 'lm-77', name: 'Meerut Cantt', area: 'Meerut', type: 'locality', city_hint: 'Meerut' },
    { id: 'lm-78', name: 'Hapur Adda Chowk', area: 'Meerut', type: 'chowk', city_hint: 'Meerut' },
    { id: 'lm-79', name: 'Shastri Nagar Meerut', area: 'Meerut', type: 'locality', city_hint: 'Meerut' },
    { id: 'lm-80', name: 'Meerut City Railway Station', area: 'Meerut', type: 'landmark', city_hint: 'Meerut' },
    // MORADABAD, BAREILLY, GORAKHPUR
    { id: 'lm-81', name: 'Moradabad Junction', area: 'Moradabad', type: 'landmark', city_hint: 'Moradabad' },
    { id: 'lm-82', name: 'Bareilly Junction', area: 'Bareilly', type: 'landmark', city_hint: 'Bareilly' },
    { id: 'lm-83', name: 'Gorakhpur Railway Station', area: 'Gorakhpur', type: 'landmark', city_hint: 'Gorakhpur' },
    { id: 'lm-84', name: 'Gorakhnath Temple', area: 'Gorakhpur', type: 'landmark', city_hint: 'Gorakhpur' },
    // UTTARAKHAND
    { id: 'lm-85', name: 'Dehradun Railway Station', area: 'Dehradun', type: 'landmark', city_hint: 'Dehradun' },
    { id: 'lm-86', name: 'ISBT Dehradun', area: 'Dehradun', type: 'landmark', city_hint: 'Dehradun' },
    { id: 'lm-87', name: 'Rajpur Road', area: 'Dehradun', type: 'road', city_hint: 'Dehradun' },
    { id: 'lm-88', name: 'IIT Roorkee', area: 'Roorkee', type: 'college', city_hint: 'Roorkee' },
    { id: 'lm-89', name: 'Haridwar Railway Station', area: 'Haridwar', type: 'landmark', city_hint: 'Haridwar' },
    { id: 'lm-90', name: 'Har Ki Pauri', area: 'Haridwar', type: 'landmark', city_hint: 'Haridwar' },
    { id: 'lm-91', name: 'Rishikesh Bus Stand', area: 'Rishikesh', type: 'landmark', city_hint: 'Rishikesh' },
    { id: 'lm-92', name: 'Laxman Jhula', area: 'Rishikesh', type: 'landmark', city_hint: 'Rishikesh' },
    { id: 'lm-93', name: 'Nainital Bus Stand', area: 'Nainital', type: 'landmark', city_hint: 'Nainital' },
    { id: 'lm-94', name: 'Mussoorie', area: 'Dehradun district', type: 'landmark', city_hint: 'Dehradun' },
    // MUMBAI
    { id: 'lm-95', name: 'Chhatrapati Shivaji Terminus', area: 'Mumbai', type: 'landmark', city_hint: 'Mumbai' },
    { id: 'lm-96', name: 'Dadar Chowk', area: 'Dadar, Mumbai', type: 'chowk', city_hint: 'Mumbai' },
    { id: 'lm-97', name: 'Bandra Worli Sea Link', area: 'Bandra, Mumbai', type: 'landmark', city_hint: 'Mumbai' },
    { id: 'lm-98', name: 'VJTI Mumbai', area: 'Matunga, Mumbai', type: 'college', city_hint: 'Mumbai' },
    { id: 'lm-99', name: 'Andheri Station', area: 'Andheri, Mumbai', type: 'landmark', city_hint: 'Mumbai' },
    { id: 'lm-100', name: 'IIT Bombay', area: 'Powai, Mumbai', type: 'college', city_hint: 'Mumbai' },
    { id: 'lm-101', name: 'Borivali Station', area: 'Borivali, Mumbai', type: 'landmark', city_hint: 'Mumbai' },
    { id: 'lm-102', name: 'Thane Station', area: 'Thane', type: 'landmark', city_hint: 'Thane' },
    { id: 'lm-103', name: 'Navi Mumbai', area: 'Navi Mumbai', type: 'locality', city_hint: 'Navi Mumbai' },
    { id: 'lm-104', name: 'Chhatrapati Shivaji International Airport', area: 'Mumbai', type: 'airport', city_hint: 'Mumbai' },
    { id: 'lm-105', name: 'Lokhandwala Complex', area: 'Andheri, Mumbai', type: 'locality', city_hint: 'Mumbai' },
    { id: 'lm-106', name: 'Worli', area: 'Mumbai', type: 'locality', city_hint: 'Mumbai' },
    // PUNE
    { id: 'lm-107', name: 'FC Road Pune', area: 'Pune', type: 'road', city_hint: 'Pune' },
    { id: 'lm-108', name: 'Kothrud', area: 'Pune', type: 'locality', city_hint: 'Pune' },
    { id: 'lm-109', name: 'Hinjewadi IT Park', area: 'Hinjewadi, Pune', type: 'locality', city_hint: 'Pune' },
    { id: 'lm-110', name: 'College of Engineering Pune', area: 'Shivajinagar, Pune', type: 'college', city_hint: 'Pune' },
    { id: 'lm-111', name: 'Shivajinagar Bus Stand', area: 'Pune', type: 'landmark', city_hint: 'Pune' },
    { id: 'lm-112', name: 'Viman Nagar', area: 'Pune', type: 'locality', city_hint: 'Pune' },
    { id: 'lm-113', name: 'Pune Airport', area: 'Lohegaon, Pune', type: 'airport', city_hint: 'Pune' },
    { id: 'lm-114', name: 'Hadapsar', area: 'Pune', type: 'locality', city_hint: 'Pune' },
    { id: 'lm-115', name: 'Wakad', area: 'Pune', type: 'locality', city_hint: 'Pune' },
    // NASHIK & NAGPUR
    { id: 'lm-116', name: 'Nashik Road Station', area: 'Nashik', type: 'landmark', city_hint: 'Nashik' },
    { id: 'lm-117', name: 'Nagpur Railway Station', area: 'Nagpur', type: 'landmark', city_hint: 'Nagpur' },
    { id: 'lm-118', name: 'VNIT Nagpur', area: 'Nagpur', type: 'college', city_hint: 'Nagpur' },
    { id: 'lm-119', name: 'Sitabuldi Chowk', area: 'Nagpur', type: 'chowk', city_hint: 'Nagpur' },
    // BANGALORE
    { id: 'lm-120', name: 'MG Road Bangalore', area: 'Bangalore', type: 'road', city_hint: 'Bengaluru' },
    { id: 'lm-121', name: 'Koramangala', area: 'Bangalore', type: 'locality', city_hint: 'Bengaluru' },
    { id: 'lm-122', name: 'Indiranagar', area: 'Bangalore', type: 'locality', city_hint: 'Bengaluru' },
    { id: 'lm-123', name: 'Electronic City', area: 'Bangalore', type: 'locality', city_hint: 'Bengaluru' },
    { id: 'lm-124', name: 'IISc Bangalore', area: 'Malleshwaram, Bangalore', type: 'college', city_hint: 'Bengaluru' },
    { id: 'lm-125', name: 'Kempegowda International Airport', area: 'Bangalore', type: 'airport', city_hint: 'Bengaluru' },
    { id: 'lm-126', name: 'Whitefield', area: 'Bangalore', type: 'locality', city_hint: 'Bengaluru' },
    { id: 'lm-127', name: 'HSR Layout', area: 'Bangalore', type: 'locality', city_hint: 'Bengaluru' },
    { id: 'lm-128', name: 'Sarjapur Road', area: 'Bangalore', type: 'road', city_hint: 'Bengaluru' },
    { id: 'lm-129', name: 'Hebbal', area: 'Bangalore', type: 'locality', city_hint: 'Bengaluru' },
    { id: 'lm-130', name: 'Yeshwanthpur', area: 'Bangalore', type: 'locality', city_hint: 'Bengaluru' },
    // HYDERABAD
    { id: 'lm-131', name: 'Charminar', area: 'Old City, Hyderabad', type: 'landmark', city_hint: 'Hyderabad' },
    { id: 'lm-132', name: 'Hitech City', area: 'Hyderabad', type: 'locality', city_hint: 'Hyderabad' },
    { id: 'lm-133', name: 'Banjara Hills', area: 'Hyderabad', type: 'locality', city_hint: 'Hyderabad' },
    { id: 'lm-134', name: 'Rajiv Gandhi International Airport', area: 'Hyderabad', type: 'airport', city_hint: 'Hyderabad' },
    { id: 'lm-135', name: 'Ameerpet', area: 'Hyderabad', type: 'locality', city_hint: 'Hyderabad' },
    { id: 'lm-136', name: 'Gachibowli', area: 'Hyderabad', type: 'locality', city_hint: 'Hyderabad' },
    { id: 'lm-137', name: 'Secunderabad Railway Station', area: 'Secunderabad', type: 'landmark', city_hint: 'Hyderabad' },
    // CHENNAI
    { id: 'lm-138', name: 'Anna Nagar', area: 'Chennai', type: 'locality', city_hint: 'Chennai' },
    { id: 'lm-139', name: 'T Nagar', area: 'Chennai', type: 'locality', city_hint: 'Chennai' },
    { id: 'lm-140', name: 'IIT Madras', area: 'Adyar, Chennai', type: 'college', city_hint: 'Chennai' },
    { id: 'lm-141', name: 'Chennai International Airport', area: 'Chennai', type: 'airport', city_hint: 'Chennai' },
    { id: 'lm-142', name: 'Chennai Central Station', area: 'Chennai', type: 'landmark', city_hint: 'Chennai' },
    { id: 'lm-143', name: 'OMR Road Chennai', area: 'Chennai', type: 'road', city_hint: 'Chennai' },
    { id: 'lm-144', name: 'Porur', area: 'Chennai', type: 'locality', city_hint: 'Chennai' },
    // KOLKATA
    { id: 'lm-145', name: 'Howrah Bridge', area: 'Kolkata', type: 'landmark', city_hint: 'Kolkata' },
    { id: 'lm-146', name: 'Park Street', area: 'Kolkata', type: 'road', city_hint: 'Kolkata' },
    { id: 'lm-147', name: 'Salt Lake City', area: 'Kolkata', type: 'locality', city_hint: 'Kolkata' },
    { id: 'lm-148', name: 'New Town Kolkata', area: 'Kolkata', type: 'locality', city_hint: 'Kolkata' },
    { id: 'lm-149', name: 'Howrah Railway Station', area: 'Howrah', type: 'landmark', city_hint: 'Kolkata' },
    { id: 'lm-150', name: 'Kolkata Airport', area: 'Dum Dum, Kolkata', type: 'airport', city_hint: 'Kolkata' },
    { id: 'lm-151', name: 'IIT Kharagpur', area: 'Kharagpur', type: 'college', city_hint: 'Kharagpur' },
    // JAIPUR
    { id: 'lm-152', name: 'Hawa Mahal', area: 'Jaipur', type: 'landmark', city_hint: 'Jaipur' },
    { id: 'lm-153', name: 'MI Road', area: 'Jaipur', type: 'road', city_hint: 'Jaipur' },
    { id: 'lm-154', name: 'Malviya Nagar Jaipur', area: 'Jaipur', type: 'locality', city_hint: 'Jaipur' },
    { id: 'lm-155', name: 'Jaipur Railway Station', area: 'Jaipur', type: 'landmark', city_hint: 'Jaipur' },
    { id: 'lm-156', name: 'Sindhi Camp Bus Stand', area: 'Jaipur', type: 'landmark', city_hint: 'Jaipur' },
    { id: 'lm-157', name: 'Mansarovar Jaipur', area: 'Jaipur', type: 'locality', city_hint: 'Jaipur' },
    { id: 'lm-158', name: 'Jagatpura', area: 'Jaipur', type: 'locality', city_hint: 'Jaipur' },
    { id: 'lm-159', name: 'Vaishali Nagar Jaipur', area: 'Jaipur', type: 'locality', city_hint: 'Jaipur' },
    // AHMEDABAD & GUJARAT
    { id: 'lm-160', name: 'Sabarmati Ashram', area: 'Ahmedabad', type: 'landmark', city_hint: 'Ahmedabad' },
    { id: 'lm-161', name: 'CG Road', area: 'Ahmedabad', type: 'road', city_hint: 'Ahmedabad' },
    { id: 'lm-162', name: 'IIM Ahmedabad', area: 'Vastrapur, Ahmedabad', type: 'college', city_hint: 'Ahmedabad' },
    { id: 'lm-163', name: 'Ahmedabad Railway Station', area: 'Ahmedabad', type: 'landmark', city_hint: 'Ahmedabad' },
    { id: 'lm-164', name: 'Satellite Ahmedabad', area: 'Ahmedabad', type: 'locality', city_hint: 'Ahmedabad' },
    { id: 'lm-165', name: 'Surat Railway Station', area: 'Surat', type: 'landmark', city_hint: 'Surat' },
    { id: 'lm-166', name: 'Vadodara Railway Station', area: 'Vadodara', type: 'landmark', city_hint: 'Vadodara' },
    { id: 'lm-167', name: 'Rajkot Bus Stand', area: 'Rajkot', type: 'landmark', city_hint: 'Rajkot' },
    { id: 'lm-168', name: 'Gandhinagar Bus Stand', area: 'Gandhinagar', type: 'landmark', city_hint: 'Gandhinagar' },
    // CHANDIGARH & PUNJAB
    { id: 'lm-169', name: 'Sector 17 Chandigarh', area: 'Chandigarh', type: 'locality', city_hint: 'Chandigarh' },
    { id: 'lm-170', name: 'PGI Chandigarh', area: 'Chandigarh', type: 'landmark', city_hint: 'Chandigarh' },
    { id: 'lm-171', name: 'ISBT Chandigarh', area: 'Chandigarh', type: 'landmark', city_hint: 'Chandigarh' },
    { id: 'lm-172', name: 'Panchkula', area: 'Haryana', type: 'locality', city_hint: 'Chandigarh' },
    { id: 'lm-173', name: 'Ludhiana Railway Station', area: 'Ludhiana', type: 'landmark', city_hint: 'Ludhiana' },
    { id: 'lm-174', name: 'Amritsar Golden Temple', area: 'Amritsar', type: 'landmark', city_hint: 'Amritsar' },
    { id: 'lm-175', name: 'Amritsar Railway Station', area: 'Amritsar', type: 'landmark', city_hint: 'Amritsar' },
    { id: 'lm-176', name: 'Jalandhar City Railway Station', area: 'Jalandhar', type: 'landmark', city_hint: 'Jalandhar' },
    { id: 'lm-177', name: 'Mohali', area: 'Punjab', type: 'locality', city_hint: 'Mohali' },
    // HARYANA
    { id: 'lm-178', name: 'Gurugram Cyber City', area: 'Gurugram', type: 'locality', city_hint: 'Gurugram' },
    { id: 'lm-179', name: 'Sohna Road', area: 'Gurugram', type: 'road', city_hint: 'Gurugram' },
    { id: 'lm-180', name: 'Golf Course Road', area: 'Gurugram', type: 'road', city_hint: 'Gurugram' },
    { id: 'lm-181', name: 'Faridabad Railway Station', area: 'Faridabad', type: 'landmark', city_hint: 'Faridabad' },
    { id: 'lm-182', name: 'Ambala Cantt', area: 'Ambala', type: 'locality', city_hint: 'Ambala' },
    { id: 'lm-183', name: 'Panipat Bus Stand', area: 'Panipat', type: 'landmark', city_hint: 'Panipat' },
    { id: 'lm-184', name: 'Karnal', area: 'Haryana', type: 'locality', city_hint: 'Karnal' },
    { id: 'lm-185', name: 'Hisar', area: 'Haryana', type: 'locality', city_hint: 'Hisar' },
    // MADHYA PRADESH
    { id: 'lm-186', name: 'New Market Bhopal', area: 'Bhopal', type: 'locality', city_hint: 'Bhopal' },
    { id: 'lm-187', name: 'DB City Mall Bhopal', area: 'Bhopal', type: 'landmark', city_hint: 'Bhopal' },
    { id: 'lm-188', name: 'Habibganj Railway Station', area: 'Bhopal', type: 'landmark', city_hint: 'Bhopal' },
    { id: 'lm-189', name: 'IIT Indore', area: 'Indore', type: 'college', city_hint: 'Indore' },
    { id: 'lm-190', name: 'Indore Railway Station', area: 'Indore', type: 'landmark', city_hint: 'Indore' },
    { id: 'lm-191', name: 'Vijay Nagar Indore', area: 'Indore', type: 'locality', city_hint: 'Indore' },
    { id: 'lm-192', name: 'Mahakaleshwar Temple', area: 'Ujjain', type: 'landmark', city_hint: 'Ujjain' },
    { id: 'lm-193', name: 'Gwalior Fort', area: 'Gwalior', type: 'landmark', city_hint: 'Gwalior' },
    // RAJASTHAN
    { id: 'lm-194', name: 'Udaipur City Palace', area: 'Udaipur', type: 'landmark', city_hint: 'Udaipur' },
    { id: 'lm-195', name: 'Jodhpur Railway Station', area: 'Jodhpur', type: 'landmark', city_hint: 'Jodhpur' },
    { id: 'lm-196', name: 'Ajmer Dargah', area: 'Ajmer', type: 'landmark', city_hint: 'Ajmer' },
    { id: 'lm-197', name: 'Kota Junction', area: 'Kota', type: 'landmark', city_hint: 'Kota' },
    { id: 'lm-198', name: 'Bikaner Railway Station', area: 'Bikaner', type: 'landmark', city_hint: 'Bikaner' },
    { id: 'lm-199', name: 'Pushkar Lake', area: 'Pushkar, Ajmer', type: 'landmark', city_hint: 'Ajmer' },
    // BIHAR & JHARKHAND
    { id: 'lm-200', name: 'Patna Junction', area: 'Patna', type: 'landmark', city_hint: 'Patna' },
    { id: 'lm-201', name: 'Gandhi Maidan Patna', area: 'Patna', type: 'landmark', city_hint: 'Patna' },
    { id: 'lm-202', name: 'NIT Patna', area: 'Patna', type: 'college', city_hint: 'Patna' },
    { id: 'lm-203', name: 'Gaya Junction', area: 'Gaya', type: 'landmark', city_hint: 'Gaya' },
    { id: 'lm-204', name: 'Bodh Gaya', area: 'Gaya district', type: 'landmark', city_hint: 'Gaya' },
    { id: 'lm-205', name: 'Ranchi Railway Station', area: 'Ranchi', type: 'landmark', city_hint: 'Ranchi' },
    { id: 'lm-206', name: 'IIT Dhanbad', area: 'Dhanbad', type: 'college', city_hint: 'Dhanbad' },
    // ODISHA
    { id: 'lm-207', name: 'Bhubaneswar Railway Station', area: 'Bhubaneswar', type: 'landmark', city_hint: 'Bhubaneswar' },
    { id: 'lm-208', name: 'Puri Temple', area: 'Puri', type: 'landmark', city_hint: 'Puri' },
    { id: 'lm-209', name: 'NIT Rourkela', area: 'Rourkela', type: 'college', city_hint: 'Rourkela' },
    // ANDHRA PRADESH
    { id: 'lm-210', name: 'Vijayawada Railway Station', area: 'Vijayawada', type: 'landmark', city_hint: 'Vijayawada' },
    { id: 'lm-211', name: 'Visakhapatnam Railway Station', area: 'Visakhapatnam', type: 'landmark', city_hint: 'Visakhapatnam' },
    { id: 'lm-212', name: 'Tirupati Temple', area: 'Tirupati', type: 'landmark', city_hint: 'Tirupati' },
    // KARNATAKA
    { id: 'lm-213', name: 'Mysore Palace', area: 'Mysore', type: 'landmark', city_hint: 'Mysore' },
    { id: 'lm-214', name: 'Mysore Railway Station', area: 'Mysore', type: 'landmark', city_hint: 'Mysore' },
    { id: 'lm-215', name: 'Hubli Railway Station', area: 'Hubli', type: 'landmark', city_hint: 'Hubli' },
    { id: 'lm-216', name: 'Mangalore Junction', area: 'Mangalore', type: 'landmark', city_hint: 'Mangalore' },
    // KERALA
    { id: 'lm-217', name: 'Kochi Airport', area: 'Kochi', type: 'airport', city_hint: 'Kochi' },
    { id: 'lm-218', name: 'Trivandrum Railway Station', area: 'Thiruvananthapuram', type: 'landmark', city_hint: 'Thiruvananthapuram' },
    { id: 'lm-219', name: 'Kozhikode Railway Station', area: 'Kozhikode', type: 'landmark', city_hint: 'Kozhikode' },
    { id: 'lm-220', name: 'Ernakulam Junction', area: 'Kochi', type: 'landmark', city_hint: 'Kochi' },
    // ASSAM & NORTHEAST
    { id: 'lm-221', name: 'Guwahati Railway Station', area: 'Guwahati', type: 'landmark', city_hint: 'Guwahati' },
    { id: 'lm-222', name: 'IIT Guwahati', area: 'Guwahati', type: 'college', city_hint: 'Guwahati' },
    // HIMACHAL PRADESH
    { id: 'lm-223', name: 'Shimla Bus Stand', area: 'Shimla', type: 'landmark', city_hint: 'Shimla' },
    { id: 'lm-224', name: 'Manali Bus Stand', area: 'Manali', type: 'landmark', city_hint: 'Manali' },
    { id: 'lm-225', name: 'Dharamshala', area: 'Himachal Pradesh', type: 'locality', city_hint: 'Dharamshala' },
    // MAJOR HIGHWAYS (useful for pickup/drop points)
    { id: 'lm-226', name: 'NH-9 Ghaziabad Toll', area: 'Delhi–Meerut Expressway', type: 'road', city_hint: 'Ghaziabad' },
    { id: 'lm-227', name: 'Yamuna Expressway', area: 'Delhi–Agra', type: 'road', city_hint: 'Noida' },
    { id: 'lm-228', name: 'NH-58 Meerut Bypass', area: 'Meerut', type: 'road', city_hint: 'Meerut' },
    { id: 'lm-229', name: 'Gurgaon Toll Plaza NH-48', area: 'Gurugram', type: 'road', city_hint: 'Gurugram' },
    { id: 'lm-230', name: 'Pune Mumbai Expressway', area: 'Maharashtra', type: 'road', city_hint: 'Pune' },
];

const TYPE_ICON = {
    college: '🎓',
    chowk: '🔄',
    road: '🛣️',
    airport: '✈️',
    landmark: '📍',
    locality: '🏘️',
    city: '🏙️',
};

function debounce(fn, ms) {
    let t;
    return (...args) => {
        clearTimeout(t);
        t = setTimeout(() => fn(...args), ms);
    };
}

export default function LocationAutocomplete({ value, onChange, placeholder = 'City or landmark', id }) {
    // value can be { name, area?, type?, city_hint?, id, state?, lat?, lng? }
    const [query, setQuery] = useState(value?.name || '');
    const [results, setResults] = useState([]);
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const wrapRef = useRef(null);
    const cache = useRef(new Map());

    const search = useMemo(() => debounce(async (q) => {
        const trimmed = q.trim().toLowerCase();
        if (!trimmed || trimmed.length < 2) { setResults([]); return; }

        // Search local landmarks
        const landmarkMatches = LANDMARKS.filter(l =>
            l.name.toLowerCase().includes(trimmed) ||
            l.area.toLowerCase().includes(trimmed) ||
            l.city_hint.toLowerCase().includes(trimmed)
        ).slice(0, 5);

        // Search DB cities
        const cacheKey = trimmed;
        let cities = [];
        if (cache.current.has(cacheKey)) {
            cities = cache.current.get(cacheKey);
        } else {
            setLoading(true);
            const { data } = await supabase
                .from('cities')
                .select('id, name, state, lat, lng')
                .ilike('name', `%${trimmed}%`)
                .limit(6);
            cities = (data || []).map(c => ({ ...c, type: 'city', area: c.state }));
            cache.current.set(cacheKey, cities);
            setLoading(false);
        }

        // Merge: cities first, then landmarks
        const combined = [...cities, ...landmarkMatches].slice(0, 8);
        setResults(combined);
        setOpen(combined.length > 0);
    }, 280), []);

    useEffect(() => { search(query); }, [query]);

    useEffect(() => {
        const handler = (e) => {
            if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    // Sync when value changes externally (e.g. reset)
    useEffect(() => {
        if (!value) setQuery('');
    }, [value]);

    const handleSelect = (item) => {
        const label = item.area ? `${item.name}, ${item.area}` : item.name;
        setQuery(label);
        onChange(item);
        setOpen(false);
        setResults([]);
    };

    return (
        <div className={styles.wrap} ref={wrapRef}>
            <input
                id={id}
                className={`input ${styles.input}`}
                type="text"
                placeholder={placeholder}
                value={query}
                autoComplete="off"
                spellCheck="false"
                onChange={(e) => {
                    setQuery(e.target.value);
                    if (!e.target.value) onChange(null);
                    setOpen(true);
                }}
                onFocus={() => query.length >= 2 && setOpen(true)}
            />
            {loading && <div className={styles.spinner} />}
            {open && results.length > 0 && (
                <div className={styles.dropdown}>
                    {results.map((item) => (
                        <button
                            key={item.id}
                            type="button"
                            className={styles.item}
                            onMouseDown={(e) => { e.preventDefault(); handleSelect(item); }}
                        >
                            <span className={styles.icon}>{TYPE_ICON[item.type] || '📍'}</span>
                            <span className={styles.details}>
                                <span className={styles.name}>{item.name}</span>
                                <span className={styles.area}>{item.area || item.state}</span>
                            </span>
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}
